const fs = require('fs');
const path = require('path');

const API_BASE = 'https://api.etsy.com/v3/application';
const IMAGE_HOSTS = new Set(['i.etsystatic.com', 'etsystatic.com']);

function listingIdFromUrl(value) {
  let input = String(value || '').trim();
  const markdown = input.match(/^\[[^\]]+\]\((https:\/\/[^\s)]+)\)$/i);
  if (markdown) input = markdown[1];

  let url;
  try { url = new URL(input); } catch {
    throw new Error('Enter a valid HTTPS Etsy listing URL.');
  }

  if (url.protocol !== 'https:' || !['etsy.com', 'www.etsy.com'].includes(url.hostname)) {
    throw new Error('Only HTTPS Etsy listing URLs are accepted.');
  }

  const segments = url.pathname.split('/').filter(Boolean);
  const listingIndex = segments.findIndex(segment => segment.toLowerCase() === 'listing');
  const id = listingIndex >= 0 ? segments[listingIndex + 1] : '';
  if (!id || !/^\d+$/.test(id)) {
    throw new Error('Could not extract a numeric listing ID from the Etsy URL.');
  }
  return id;
}

function formatPrice(price) {
  if (price == null) return '';
  if (typeof price === 'string' || typeof price === 'number') return String(price);
  const amount = Number(price.amount);
  const divisor = Number(price.divisor);
  const currency = String(price.currency_code || '').trim();
  if (!Number.isFinite(amount) || !Number.isFinite(divisor) || divisor <= 0) return '';
  return (currency ? currency + ' ' : '') + (amount / divisor).toFixed(2);
}

async function requestJson(endpoint, apiKey) {
  const response = await fetch(API_BASE + endpoint, {
    headers: { 'x-api-key': apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(30000)
  });
  const body = await response.text();
  let data;
  try { data = JSON.parse(body); } catch {
    throw new Error('Etsy API returned invalid JSON (HTTP ' + response.status + ').');
  }
  if (!response.ok) {
    const detail = data?.error || data?.message || 'request rejected';
    throw new Error('Etsy API request failed (HTTP ' + response.status + '): ' + String(detail).slice(0, 240));
  }
  return data;
}

async function downloadImage(value, outputPath) {
  let url;
  try { url = new URL(String(value || '')); } catch {
    throw new Error('Etsy did not provide a valid product image URL.');
  }
  if (url.protocol !== 'https:' || !IMAGE_HOSTS.has(url.hostname)) {
    throw new Error('Product image is not hosted on an approved Etsy image domain.');
  }

  const response = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'follow' });
  let finalUrl;
  try { finalUrl = new URL(response.url || url.toString()); } catch {
    throw new Error('Product image returned an invalid redirect URL.');
  }
  if (finalUrl.protocol !== 'https:' || !IMAGE_HOSTS.has(finalUrl.hostname)) {
    throw new Error('Product image redirected outside the approved Etsy image domain.');
  }
  if (!response.ok) {
    throw new Error('Could not download Etsy product image (HTTP ' + response.status + ').');
  }
  if (!(response.headers.get('content-type') || '').toLowerCase().startsWith('image/')) {
    throw new Error('Etsy did not return an image.');
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 1000 || bytes.length > 12582912) {
    throw new Error('Product image must be between 1 KB and 12 MB.');
  }
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, bytes);
  return outputPath;
}

async function getEtsyListing(value, imagePath) {
  const id = listingIdFromUrl(value);
  const keystring = process.env.ETSY_KEYSTRING;
  const sharedSecret = process.env.ETSY_SHARED_SECRET;
  if (!keystring || !sharedSecret) {
    throw new Error('ETSY_KEYSTRING and ETSY_SHARED_SECRET must be configured as GitHub Actions secrets.');
  }
  const apiKey = keystring + ':' + sharedSecret;

  // Both public listing endpoints were verified with x-api-key only; no OAuth token is used.
  const [listing, imagePayload] = await Promise.all([
    requestJson('/listings/' + id, apiKey),
    requestJson('/listings/' + id + '/images', apiKey)
  ]);

  const title = String(listing.title || '').trim();
  const description = String(listing.description || '').trim();
  const price = formatPrice(listing.price);
  const records = Array.isArray(imagePayload.results)
    ? imagePayload.results
    : (Array.isArray(imagePayload) ? imagePayload : []);
  const image = records.find(item => item && (item.url_fullxfull || item.url))
    || records[0];
  const imageUrl = image?.url_fullxfull || image?.url;

  if (title.length < 3) throw new Error('Etsy API did not return a usable listing title.');
  if (!imageUrl) throw new Error('Etsy API did not return a usable listing image.');
  await downloadImage(imageUrl, imagePath);

  return {
    title: title.slice(0, 240),
    description: description.slice(0, 5000),
    price,
    imagePath,
    listingUrl: 'https://www.etsy.com/listing/' + id,
    listingId: id
  };
}

async function getManualListing({ title, description = '', price = '', imageUrl }, imagePath) {
  const cleanTitle = String(title || '').trim();
  const cleanDescription = String(description || '').trim();
  const cleanPrice = String(price || '').trim();
  if (cleanTitle.length < 3 || cleanTitle.length > 240) {
    throw new Error('Manual product title is required (3–240 characters).');
  }
  if (cleanDescription.length > 5000) {
    throw new Error('Manual product description must be 5,000 characters or fewer.');
  }
  if (cleanPrice.length > 100) {
    throw new Error('Manual product price must be 100 characters or fewer.');
  }
  if (!imageUrl) throw new Error('Manual mode requires a direct public Etsy product image URL.');
  await downloadImage(String(imageUrl).trim(), imagePath);
  return {
    title: cleanTitle,
    description: cleanDescription,
    price: cleanPrice,
    imagePath,
    listingUrl: 'Manual product details'
  };
}

module.exports = { listingIdFromUrl, getEtsyListing, getManualListing, formatPrice };
