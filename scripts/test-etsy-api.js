const API_BASE = 'https://api.etsy.com/v3/application';

function listingIdFromUrl(value) {
  let input = String(value || '').trim();
  const open = input.lastIndexOf('](');
  if (input.startsWith('[') && open > 0 && input.endsWith(')')) input = input.slice(open + 2, -1);
  let url;
  try { url = new URL(input); } catch { throw new Error('Enter a valid Etsy listing URL.'); }
  if (url.protocol !== 'https:' || !['etsy.com', 'www.etsy.com'].includes(url.hostname)) {
    throw new Error('Only HTTPS Etsy listing URLs are accepted.');
  }
  const segments = url.pathname.split('/').filter(Boolean);
  const listingIndex = segments.findIndex(segment => segment.toLowerCase() === 'listing');
  const id = listingIndex >= 0 ? segments[listingIndex + 1] : '';
  if (!id || !/^\d+$/.test(id)) throw new Error('Could not extract a listing ID from the Etsy URL.');
  return id;
}

async function request(path, apiKey) {
  const response = await fetch(API_BASE + path, {
    headers: { 'x-api-key': apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(30000)
  });
  const body = await response.text();
  let data;
  try { data = JSON.parse(body); } catch { data = null; }
  return { status: response.status, ok: response.ok, data, body: body.slice(0, 500) };
}

async function main() {
  const keystring = process.env.ETSY_KEYSTRING;
  const sharedSecret = process.env.ETSY_SHARED_SECRET;
  const url = process.env.PRODUCT_URL;
  if (!keystring || !sharedSecret) throw new Error('ETSY_KEYSTRING and ETSY_SHARED_SECRET GitHub secrets are required.');
  const id = listingIdFromUrl(url);
  const apiKey = keystring + ':' + sharedSecret;
  console.log('Listing ID:', id);

  const [images, listing] = await Promise.all([
    request('/listings/' + id + '/images', apiKey),
    request('/listings/' + id, apiKey)
  ]);

  console.log('\nIMAGE ENDPOINT (API key only)');
  console.log('HTTP status:', images.status);
  if (images.ok) {
    const records = Array.isArray(images.data?.results) ? images.data.results : (Array.isArray(images.data) ? images.data : []);
    console.log('Image records:', records.length);
    console.log('First image URL available:', Boolean(records[0]?.url_fullxfull || records[0]?.url));
  } else {
    console.log('Response:', images.body);
  }

  console.log('\nLISTING DETAILS ENDPOINT (API key only)');
  console.log('HTTP status:', listing.status);
  if (listing.ok) {
    const item = listing.data || {};
    console.log('Title available:', Boolean(item.title));
    console.log('Description available:', Boolean(item.description));
    console.log('Price available:', Boolean(item.price));
    console.log('Title:', item.title || '(not returned)');
    console.log('Price:', item.price ?? '(not returned)');
  } else {
    console.log('Listing details were not accessible with API key only.');
    console.log('Response:', listing.body);
    console.log('This endpoint may require OAuth or a different Etsy app access level.');
  }

  if (!images.ok) throw new Error('The image endpoint test failed with HTTP ' + images.status + '.');
  console.log('\nImage endpoint test passed. No GPT or FLUX calls were made.');
}

main().catch(error => { console.error('API test failed:', error.message); process.exit(1); });
