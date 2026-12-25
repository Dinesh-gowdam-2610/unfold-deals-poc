# Unfold Deals — AI Advertising Creative Generator

Generate **two product-specific Etsy advertising creatives** from a public Etsy listing URL. The workflow retrieves the listing and its primary product image, uses Cloudflare Workers AI for product analysis, Cloudflare FLUX for photographic scene generation, and Node Canvas to composite the original product image, promotional copy, and Unfold Deals branding.

## Current proof-of-concept workflow

1. Start the GitHub Actions **Generate Unfold Deals Ads** workflow manually and provide a public Etsy listing URL.
2. Retrieve public Etsy listing metadata and the primary product image using the Etsy API key-only read path.
3. Analyse the product with Cloudflare Workers AI.
4. Generate two distinct, product-specific photographic backgrounds with Cloudflare FLUX.
5. Use Node Canvas to place the original product image, copy, and official Unfold Deals logo into two deterministic ad compositions.
6. Run offline checks and validate the generated outputs.
7. Upload the two final PNGs and campaign analysis as a GitHub Actions artifact.

The current output is exactly two 1200 × 1500 PNG creatives per successful run. The scenes and campaign concepts are generated from the product; the composition engine controls the final layout rather than trusting arbitrary AI-provided coordinates.

Etsy may restrict automated access. The workflow does not bypass CAPTCHA or access controls. If the listing cannot be retrieved, generation stops with an actionable error.

## Requirements and GitHub Actions secrets

- Node.js 20+
- Cloudflare account with Workers AI access

Configure these repository secrets:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `ETSY_KEYSTRING`
- `ETSY_SHARED_SECRET`

The generation workflow uses Cloudflare Workers AI; an OpenAI API key is not required by the current workflow.

Provider usage may be billable. Offline checks do not call the AI providers. Manually running the generation workflow does.

## Run locally

```bash
npm ci
export CLOUDFLARE_ACCOUNT_ID="..."
export CLOUDFLARE_API_TOKEN="..."
export ETSY_KEYSTRING="..."
export ETSY_SHARED_SECRET="..."
npm run generate:ai -- --url "https://www.etsy.com/listing/..."
```

Optional logo: add `--logo "/path/to/logo.png"`. Validate a run with `npm run validate:ai -- --run-id YOUR_RUN_ID`.

## Output

- Backgrounds: `storage/backgrounds/RUN_ID/`
- Final images and `campaign-analysis.json`: `storage/final/RUN_ID/`

GitHub Actions uploads the final directory as an artifact. The workflow artifact currently has a 14-day retention period.

## Security

- Keep API credentials in GitHub Actions secrets or local environment variables.
- Only public HTTPS Etsy listing URLs are accepted.
- Image downloads are restricted to Etsy's image CDN.
- The workflow respects Etsy access controls.
- Do not commit API keys, tokens, or private user data.

## Project status and next milestone

The image-generation proof of concept has passed its end-to-end GitHub Actions run. See [Phase 0 POC closeout and next-phase plan](docs/phase-0-poc-closeout.md).

The next phase is architecture and technical verification for a secure user-facing service. Hosting, authentication, private file delivery, history, and LinkedIn publishing are not implemented by this repository's current POC workflow. Do not treat them as production-ready until separately designed, tested, and approved.
