# SoraSignals, in plain language

## Plain-language explanation

SoraSignals looks for price differences for the same crypto coin on different trading venues. It helps a trader check whether that gap may still matter after trading fees, withdrawal costs, network fees, available order size, and possible slippage.

The number is an estimate, not a promise. Prices can move, a trade may not fill, and moving coins between venues can take time. The public product FAQ says users keep control of their funds and place trades through their own accounts.

## A small made-up example

These figures are made up. Real prices and costs can change, and a trade may not fill at the shown price.

## Terms you may see

- **CEX:** A crypto exchange run by a company.
- **DEX:** A trading service that runs through blockchain software.
- **Spread:** The price difference for the same coin in two places.
- **Order-book depth:** How much can be bought or sold near the current price.
- **Net estimate:** The spread after estimated costs; it is not guaranteed profit.

## Opportunity flow

1. **Compare:** Same coin, two venues; find a possible price gap.
2. **Check depth:** Is enough of the coin available at the shown price?
3. **Subtract costs:** Trading fees, withdrawal, network cost, and slippage.
4. **Review the result:** See the net estimate and spread history.
5. **Decide yourself:** Place any trade through your own account.

## HLD definition

High-level design (HLD) is a map of the main software parts and arrows between them. This diagram describes only the assignment demo; it does not claim to show SoraSignals' private internal architecture.

## High-level design components

- **Browser frontend:** The page, scanner, route details, fee calculator, watchlist, theme control, and local SoraPilot-style preview.
- **Node API backend:** Serves the local page and returns filtered sample opportunities and route details. It checks demo alert preferences and keeps them in temporary server memory only.
- **Shared sample data:** `shared/opportunities.js` contains the same illustrative routes and fee assumptions used by both frontend and backend.
- **Browser fallback:** If the API is unavailable, the browser uses the bundled sample data. The public page is static, so it uses this fallback and browser storage.

## Services not connected

This demo does not connect to live exchange feeds, call an AI model, send Telegram/email/webhook alerts, infer a visitor's location, or place trades.

## Possible next step

A later version could connect a trusted market-data source, keep historical observations in a database, and deliver notifications through a secure service. Order execution would be a separate feature with its own user permission and security work.

