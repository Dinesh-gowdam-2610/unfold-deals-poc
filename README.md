# Unfold Deals — AI Promotional Image Generator

Generate five premium promotional images for digital products and Etsy listings using Cloudflare Workers AI FLUX and Node.js Canvas.

## Features

- Five distinct promotional layouts.
- AI-generated photographic backgrounds using FLUX.1 Schnell.
- Dynamic product title, description, price and features.
- Product screenshot compositing.
- Optional Unfold Deals logo.
- Automatic image output and validation.
- Separate output folders for each generation run.

## Technology

- JavaScript
- Node.js 20+
- Node Canvas
- Cloudflare Workers AI
- FLUX.1 Schnell

## Requirements

- Node.js 20 or later
- npm
- Cloudflare account
- Cloudflare API token with Workers AI permissions

## Installation

```bash
npm ci
```

## Configuration

Set these environment variables in your terminal:

```bash
export CLOUDFLARE_ACCOUNT_ID="YOUR_ACCOUNT_ID"
export CLOUDFLARE_API_TOKEN="YOUR_API_TOKEN"
```

Never commit API credentials or `.env` files.

## Generate Promotional Images

Provide the product information and image path dynamically:

```bash
npm run generate:ai -- \
  --title "Digital Budget Planner" \
  --description "Manage your monthly budget and savings goals." \
  --price "$9.99" \
  --features "Monthly budget tracking,Savings tracker,Expense management" \
  --format "Digital download" \
  --image "/path/to/product-image.png" \
  --brand "Unfold Deals" \
  --logo "/path/to/logo.png"
```

The logo argument is optional.

## Validate Generated Images

Use the Run ID printed by the generator:

```bash
npm run validate:ai -- --run-id YOUR_RUN_ID
```

## Output

Generated backgrounds:

`storage/backgrounds/RUN_ID/`

Final promotional images:

`storage/final/RUN_ID/`

Each run produces five PNG images at 1200 × 1500 pixels.

## Available Commands

| Command                                       | Purpose                          |
| --------------------------------------------- | -------------------------------- |
| `npm ci`                                      | Install dependencies             |
| `npm test`                                    | Run syntax checks                |
| `npm run generate:ai`                         | Generate five promotional images |
| `npm run validate:ai -- --run-id YOUR_RUN_ID` | Validate generated images        |

## Security

- Keep Cloudflare credentials private.
- Never commit API tokens.
- Do not upload private product files or generated customer assets.

## Project Status

Local production package prepared. Cloudflare credentials and a live generation run are required to validate the complete AI workflow.
