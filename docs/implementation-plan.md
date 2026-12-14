# Implementation plan and requirement map

## 1. Read the assignment and define the deliverables

**Done.** The PDF has two required outputs: an original, responsive landing page and a 1–3 page review of the existing SoraSignals website. The landing page must cover the major product features, use sample data only when identified, and include mobile/tablet/desktop layouts. The review needs Pros, Cons, Improvements, and five ranked actions.

The PDF also asks for public source code and a working deployed link. The email submission asks for the applicant's contact details; those are not part of the local implementation and were not invented.

## 2. Confirm product facts before writing copy

**Done.** Public SoraSignals descriptions were used to ground the landing page: cross-exchange CEX/DEX scanning, liquidity and order-book depth, fee-aware estimates, Telegram alerts, plan tiers, venue/network coverage, and the stated non-custodial model. The landing page labels every synthetic price, depth value, chart, and calculation as a sample.

## 3. Build the frontend as an independent layer

**Done.** `frontend/` contains semantic page structure, responsive styles, the original brand mark, client interactions, and the browser-safe opportunity data module. The sections follow a visitor path from product explanation to sample scanner, cost/route context, plans, resources, and FAQ.

## 4. Build the backend as an independent layer

**Done.** `backend/` contains a dependency-free Node.js API and static server. The API serves health and summary data, filters/sorts opportunities, returns route details, and validates a demo alert preference. It does not call exchanges or send messages.

## 5. Integrate frontend and backend

**Done.** The browser fetches its initial and filtered opportunity data from `/api/opportunities`, fetches route details on Inspect, and posts demo alert settings to `/api/alerts`. If the API is unavailable, the frontend falls back to the same sample dataset so the static landing page still works.

## 6. Cover the product workflow and responsive states

**Done.** Search, route filters, sort order, local watchlist, light/dark theme, fee-size slider, alert dialog, mobile navigation, and FAQ disclosures are implemented. Interactive controls use labels and state attributes; reduced-motion preferences are respected.

## 7. Write the website review

**Done.** `docs/website-review.md` is the editable report source. It separates observed public-page evidence from features that could not be tested in a signed-in browser and ranks five practical improvements.

## 8. Package for hosting and source review

**Done.** `npm run build:site` assembles the frontend and shared browser-safe data in `site/dist/`, with the Site hosting manifest in `site/.openai/hosting.json`. The public repository target supplied by the user is the source delivery location for the complete structure, implementation plan, and review PDF.

