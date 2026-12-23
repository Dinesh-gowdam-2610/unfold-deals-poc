const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  listingIdFromUrl,
  getEtsyListing,
  getManualListing,
  formatPrice
} = require('../src/services/etsy-listing');

async function main() {
  assert.equal(listingIdFromUrl('https://www.etsy.com/in-en/listing/4641635847/example'), '4641635847');
  assert.equal(listingIdFromUrl('[Open listing](https://www.etsy.com/listing/123456789/example)'), '123456789');
  assert.equal(formatPrice({ amount: 10000, divisor: 100, currency_code: 'INR' }), 'INR 100.00');
  assert.throws(() => listingIdFromUrl('https://example.com/listing/123'), /Only HTTPS Etsy/);

  const originalFetch = global.fetch;
  const originalKey = process.env.ETSY_KEYSTRING;
  const originalSecret = process.env.ETSY_SHARED_SECRET;
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'unfold-etsy-test-'));
  const imageBytes = Buffer.alloc(2048, 7);
  const calls = [];
  process.env.ETSY_KEYSTRING = 'test-key';
  process.env.ETSY_SHARED_SECRET = 'test-secret';

  global.fetch = async (input, options = {}) => {
    const url = String(input);
    calls.push({ url, headers: options.headers || {} });
    if (url.endsWith('/listings/4641635847')) {
      return {
        ok: true, status: 200,
        text: async () => JSON.stringify({
          title: 'Sample Etsy Digital Planner',
          description: 'A test description',
          price: { amount: 1250, divisor: 100, currency_code: 'USD' }
        })
      };
    }
    if (url.endsWith('/listings/4641635847/images')) {
      return {
        ok: true, status: 200,
        text: async () => JSON.stringify({
          results: [{ url_fullxfull: 'https://i.etsystatic.com/123/il/test.jpg' }]
        })
      };
    }
    if (url === 'https://i.etsystatic.com/123/il/test.jpg') {
      return {
        ok: true, status: 200, url,
        headers: { get: name => name.toLowerCase() === 'content-type' ? 'image/jpeg' : null },
        arrayBuffer: async () => imageBytes
      };
    }
    throw new Error('Unexpected mocked fetch: ' + url);
  };

  try {
    const output = path.join(temp, 'api-product.jpg');
    const listing = await getEtsyListing(
      'https://www.etsy.com/in-en/listing/4641635847/sample',
      output
    );
    assert.equal(listing.title, 'Sample Etsy Digital Planner');
    assert.equal(listing.price, 'USD 12.50');
    assert.equal(listing.listingId, '4641635847');
    assert.equal(fs.statSync(output).size, imageBytes.length);
    assert.equal(calls.length, 3);
    for (const call of calls.slice(0, 2)) {
      assert.equal(call.headers['x-api-key'], 'test-key:test-secret');
      assert.equal(call.headers.Authorization, undefined);
    }

    const manualOutput = path.join(temp, 'manual-product.jpg');
    const manual = await getManualListing({
      title: 'Manual Product Title',
      description: 'Manual description',
      price: 'USD 9.99',
      imageUrl: 'https://i.etsystatic.com/123/il/test.jpg'
    }, manualOutput);
    assert.equal(manual.title, 'Manual Product Title');
    assert.equal(fs.statSync(manualOutput).size, imageBytes.length);
    console.log('PASS: Etsy URL parsing');
    console.log('PASS: Etsy API key-only listing and image retrieval (mocked; no network calls)');
    console.log('PASS: Manual product fallback (mocked; no network calls)');
    console.log('PASS: Price formatting and image validation');
  } finally {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.ETSY_KEYSTRING;
    else process.env.ETSY_KEYSTRING = originalKey;
    if (originalSecret === undefined) delete process.env.ETSY_SHARED_SECRET;
    else process.env.ETSY_SHARED_SECRET = originalSecret;
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error('Listing tests failed:', error);
  process.exit(1);
});
