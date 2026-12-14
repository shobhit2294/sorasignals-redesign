# SoraSignals landing page

An original, responsive landing page for the SoraSignals hiring assignment, with a small Node API that feeds its interactive scanner demo.

## Project structure

```text
frontend/                  Landing page, styles, browser interactions, API client
  assets/                  Original SVG brand mark
backend/                   Node.js HTTP API and local static-file server
  src/server.js            HTTP server and secure static-file handling
  src/routes.js            Health, summary, opportunities, detail, and demo-alert routes
api/[...path].js           Vercel serverless entry point for the same API routes
vercel.json                Vercel build and static-output settings
shared/opportunities.js    Sample routes and fee model shared by both layers
scripts/build-site.mjs     Copies the browser app into the static Site output
site/                      Site hosting manifest and generated dist/ output
docs/implementation-plan.md Requirement breakdown and integration notes
docs/requirement-audit.md   Assignment checklist with demo boundaries
docs/project-explainer.md  Plain-language product guide and HLD notes
docs/website-review.md     Editable source for the website review
output/pdf/                Plain-language explainer and website review PDF
scripts/build-review-pdf.mjs Build the explainer and review PDF
```

## Run locally

Requires Node.js 18 or newer. There are no third-party package dependencies.

```bash
npm start
```

Open `http://127.0.0.1:3000`. For automatic server restarts while editing, run `npm run dev`.

## API

- `GET /api/health` — confirms the demo API is available.
- `GET /api/summary` — returns counts for the sample dataset.
- `GET /api/opportunities?search=SOL&route=cex-dex&sort=spread` — filters and sorts sample opportunities.
- `GET /api/opportunities/:id` — returns a sample opportunity and its illustrative fee assumptions.
- `POST /api/alerts` — validates and temporarily holds a demo alert threshold and Telegram, email, or webhook channel selection in server memory.

Every response is demonstration data. The backend does not connect to exchange APIs, use credentials, place orders, or send notifications. The frontend uses its bundled sample data if the API is unavailable, which keeps the static landing page functional after deployment.

## Build the static landing page

```bash
npm run build:site
```

The output is written to `site/dist/` for static hosting.

## Deploy to Vercel

The root `vercel.json` runs this build and serves `site/dist/`. The `api/[...path].js` function sends `/api/*` requests to the same handlers used by the local Node server, so the sample scanner API is available on Vercel too. The API uses illustrative data, and demo alert preferences are held in temporary function memory rather than a database; the browser can keep a local fallback when the API is unavailable.

## Assignment coverage

The landing page includes the product explanation, CEX and DEX sample opportunity stream, search, route filters, sorting, a clearly synthetic route-availability preview, same-asset route comparison through the SoraPilot demo, detail context, order-book depth, a fee calculator, networks, watchlists, Telegram/email/webhook alert preferences, themes, pricing, a community-chat illustration, referrals/rewards, learning resources, and FAQ. Sample values and the local SoraPilot preview are identified as illustrative throughout. See `docs/requirement-audit.md` for a requirement-by-requirement map and limitations.

The three-page PDF includes a beginner-friendly product explanation, opportunity flow, high-level design diagram for this demo, and the public-site review. Its editable sources are `docs/project-explainer.md` and `docs/website-review.md`.

Rebuild the PDF with:

```bash
npm run build:review-pdf
```

## Public submission links

- Live landing-page preview: [SoraSignals redesign](https://sorasignals-signal-landing-shobhit.shobhit-mish-2146.chatgpt.site)
- Public source repository: [shobhit2294/sorasignals-redesign](https://github.com/shobhit2294/sorasignals-redesign)
- Product explainer and website review: [three-page PDF](https://github.com/shobhit2294/sorasignals-redesign/blob/main/output/pdf/SoraSignals_Website_Review.pdf)

