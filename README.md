# Unfold Deals — AI Advertising Creative Generator

Generate **two product-specific Etsy advertising creatives** from a public Etsy listing URL. GPT analyses listing copy and the main product image, creates two distinct campaign concepts, and FLUX creates the photographic scenes. Node Canvas overlays the exact listing image and legible promotional copy.

## Workflow

1. Enter a public Etsy listing URL in the GitHub Actions **Generate Unfold Deals Ads** workflow.
2. The workflow retrieves public listing metadata and the primary image from Etsy.
3. OpenAI analyses the listing text and image, then returns exactly two original creative concepts and layout coordinates.
4. Cloudflare Workers AI FLUX generates the two background scenes.
5. Canvas composites the real product screenshot, headline, benefits, price, and Unfold Deals branding.
6. Validation checks both PNGs, dimensions, readability, and uniqueness. Final files and campaign analysis are uploaded as an artifact.

Etsy may restrict automated access. The workflow does not bypass CAPTCHA or access controls. If the listing page does not expose its title or image, generation stops with an actionable error.

## Requirements

- Node.js 20+
- Cloudflare account and Workers AI API token
- OpenAI API key with API access

## GitHub Actions secrets

Configure repository secrets: \`OPENAI_API_KEY\`, \`CLOUDFLARE_ACCOUNT_ID\`, and \`CLOUDFLARE_API_TOKEN\`.

API usage is billed by the respective providers. Syntax checks do not call OpenAI or FLUX. Running the manual generation workflow does.

## Run locally

\`\`\`bash
npm ci
export OPENAI_API_KEY="..."
export CLOUDFLARE_ACCOUNT_ID="..."
export CLOUDFLARE_API_TOKEN="..."
npm run generate:ai -- --url "https://www.etsy.com/listing/..."
\`\`\`

Optional logo: add \`--logo "/path/to/logo.png"\`. Validate with \`npm run validate:ai -- --run-id YOUR_RUN_ID\`.

## Output

- Backgrounds: \`storage/backgrounds/RUN_ID/\`
- Two final 1200 × 1500 PNGs and \`campaign-analysis.json\`: \`storage/final/RUN_ID/\`

Each run creates exactly two images. Scenes, art direction, copy, and composition are generated from the actual product, not a fixed five-layout set.

## Security

Keep API keys in secrets or environment variables. Only public HTTPS Etsy listing URLs are accepted; image downloads are restricted to Etsy's image CDN. Etsy access checks are respected.
