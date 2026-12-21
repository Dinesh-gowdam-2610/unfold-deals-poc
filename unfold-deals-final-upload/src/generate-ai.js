const fs = require('fs');
const path = require('path');

const { inferProduct } = require('./services/product-intelligence');
const { createPrompts } = require('./services/prompt-engine');
const { generateBackground } = require('./services/flux-engine');
const { compositeOne } = require('./services/canvas-compositor');

function readArgs() {
  const args = process.argv.slice(2);
  const values = {};

  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) continue;
    const key = args[i].slice(2);
    const value = args[i + 1];

    if (!value || value.startsWith('--')) {
      throw new Error(`Missing value for --${key}`);
    }

    values[key] = value;
    i++;
  }

  return values;
}

function main() {
  return run();
}

async function run() {
  const args = readArgs();

  if (!args.title) throw new Error('Please provide --title.');
  if (!args.image) throw new Error('Please provide --image.');

  const imagePath = path.resolve(args.image);
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Product image not found: ${imagePath}`);
  }

  const logoPath = args.logo ? path.resolve(args.logo) : null;
  if (logoPath && !fs.existsSync(logoPath)) {
    throw new Error(`Logo image not found: ${logoPath}`);
  }

  let features = [];
  if (args.features) {
    try {
      features = JSON.parse(args.features);
      if (!Array.isArray(features)) throw new Error();
    } catch {
      features = args.features.split(',').map(x => x.trim()).filter(Boolean);
    }
  }

  const product = {
    title: args.title,
    description: args.description || '',
    shortDescription: args.description || '',
    price: { display: args.price || '' },
    features,
    format: args.format || 'Digital download',
    brand: args.brand || 'Unfold Deals',
    imagePath,
    logoPath
  };

  const intel = inferProduct(product);
  const prompts = createPrompts(intel);

  const runId = new Date().toISOString().replace(/[:.]/g, '-');
  const backgroundDir = path.resolve('storage/backgrounds', runId);
  const finalDir = path.resolve('storage/final', runId);

  fs.mkdirSync(backgroundDir, { recursive: true });
  fs.mkdirSync(finalDir, { recursive: true });

  console.log(`Run ID: ${runId}`);
  console.log(`Product category: ${intel.category}`);
  console.log(`Generating ${prompts.length} promotional images.`);

  for (let i = 0; i < prompts.length; i++) {
    const item = prompts[i];
    const backgroundPath = path.join(backgroundDir, `${item.id}.jpg`);
    const finalPath = path.join(finalDir, `unfold-deals-${i + 1}.png`);

    console.log(`\n[${i + 1}/5] ${item.name}`);
    console.log('Generating background...');

    const result = await generateBackground(item.prompt, backgroundPath);
    console.log(`Background saved: ${result.outputPath} (${result.bytes} bytes)`);

    console.log('Compositing product image and promotional text...');
    await compositeOne(intel, item, backgroundPath, finalPath, i);

    console.log(`Final image saved: ${finalPath}`);
  }

  console.log('\nAll five images generated.');
  console.log(`Run ID for validation: ${runId}`);
  console.log(`Final images: ${finalDir}`);
}

main().catch(error => {
  console.error('\nAI generation failed:', error.message);
  process.exit(1);
});
