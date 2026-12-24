# Costco Adjuster — Web

Static, client-side web version of Costco Adjuster: a landing page, an in-browser app preview, and a real eligibility checker for Costco price-adjustment requests.

Live: https://amitagrawal.github.io/costco-adjuster-web/

## What is here

- `index.html` — landing page.
- `app/` — in-browser app: a clearly labeled simulated preview (sample data, nothing sent to Costco) plus the eligibility checker and local-run guide.
- `rules/` — dependency-free ESM port of the CU1491 v35.0 eligibility rules (`rules.js`) and request-text builder (`request.js`).
- `ai/` — optional bring-your-own-key AI assist (`ai.js`). Off by default; a key you enter is stored only in your browser's `localStorage` and sent only to the provider you choose.
- `fonts/`, `img/`, `tokens.css`, `base.css` — self-hosted assets and styles.

## What the web version cannot do

Live price checks, Costco order sync, and filing requests require the local desktop app on your own Mac. The website never asks for your Costco password and has no server.

## Notes

- Everything is static; no build step, no external requests except optional user-initiated AI provider calls.
- Eligibility verdicts are generated in your browser from the rules in `rules/rules.js` and are not legal or financial advice. Confirm the current Costco policy before relying on a result.
- The simulated app preview uses sample data and does not contact Costco.
