const fs = require('fs');
const path = require('path');

const MODEL = '@cf/black-forest-labs/flux-1-schnell';

function getCredentials() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;

  if (!accountId || !apiToken) {
    throw new Error(
      'Cloudflare credentials are not available in this terminal session. ' +
      'Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN, then retry.'
    );
  }

  return { accountId, apiToken };
}

async function generateBackground(prompt, outputPath) {
  const { accountId, apiToken } = getCredentials();
  const endpoint =
    `https://${'api.cloudflare.com'}/client/v4/accounts/${accountId}/ai/run/${MODEL}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      prompt,
      steps: 4
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Cloudflare FLUX request failed (${response.status}): ${detail.slice(0, 1200)}`);
  }

  const contentType = response.headers.get('content-type') || '';

  // Support JSON/base64 responses and direct image responses.
  let imageBuffer;
  if (contentType.includes('application/json')) {
    const payload = await response.json();
    const encoded = payload?.result?.image || payload?.image;

    if (typeof encoded !== 'string' || !encoded.length) {
      throw new Error('Cloudflare returned JSON but no result.image base64 payload was found.');
    }

    imageBuffer = Buffer.from(encoded, 'base64');
  } else {
    imageBuffer = Buffer.from(await response.arrayBuffer());
  }

  if (imageBuffer.length < 1000) {
    throw new Error('The generated background response is unexpectedly small.');
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, imageBuffer);

  return {
    outputPath,
    bytes: imageBuffer.length,
    contentType
  };
}

module.exports = { generateBackground };
