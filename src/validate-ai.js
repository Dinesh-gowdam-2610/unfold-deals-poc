const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadImage } = require('canvas');

const DIRECTIONS = [
  '01-hero-campaign',
  '02-editorial-split',
  '03-product-showcase',
  '04-price-campaign',
  '05-aspirational-story'
];

async function main() {
  const args = process.argv.slice(2);
  const runIndex = args.indexOf('--run-id');

  if (runIndex === -1 || !args[runIndex + 1]) {
    throw new Error('Usage: npm run validate:ai -- --run-id YOUR_RUN_ID');
  }

  const runId = args[runIndex + 1];

  if (!/^[a-zA-Z0-9T_-]+$/.test(runId)) {
    throw new Error('Invalid run ID.');
  }

  const backgrounds = path.resolve('storage/backgrounds', runId);
  const outputs = path.resolve('storage/final', runId);

  if (!fs.existsSync(backgrounds) || !fs.existsSync(outputs)) {
    throw new Error(`Run folders not found for: ${runId}`);
  }

  let failures = 0;
  const hashes = new Set();

  function check(ok, message) {
    console.log(`${ok ? 'PASS' : 'FAIL'}: ${message}`);
    if (!ok) failures++;
  }

  for (let i = 0; i < 5; i++) {
    const background = path.join(backgrounds, `${DIRECTIONS[i]}.jpg`);
    const output = path.join(outputs, `unfold-deals-${i + 1}.png`);

    check(fs.existsSync(background), `FLUX background ${i + 1} exists`);
    check(fs.existsSync(output), `Final image ${i + 1} exists`);

    if (fs.existsSync(background)) {
      try {
        const image = await loadImage(background);
        check(image.width > 0 && image.height > 0,
          `Background ${i + 1} is a readable image`);
      } catch {
        check(false, `Background ${i + 1} is a readable image`);
      }
    }

    if (!fs.existsSync(output)) continue;

    const buffer = fs.readFileSync(output);
    const isPng = buffer.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    );

    check(isPng, `Final image ${i + 1} is PNG`);
    if (!isPng) continue;

    try {
      const image = await loadImage(output);
      check(image.width === 1200 && image.height === 1500,
        `Final image ${i + 1} is 1200x1500`);
    } catch {
      check(false, `Final image ${i + 1} is readable`);
    }

    const hash = crypto.createHash('sha256').update(buffer).digest('hex');
    check(!hashes.has(hash), `Final image ${i + 1} has unique content`);
    hashes.add(hash);
  }

  check(hashes.size === 5, 'Five distinct final images exist');

  console.log(`\nAI validation: ${failures === 0 ? 'PASS' : 'FAIL'} (${failures} failures)`);

  if (failures) process.exitCode = 1;
}

main().catch(error => {
  console.error('\nValidation error:', error.message);
  process.exitCode = 1;
});
