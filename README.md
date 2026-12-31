# FileSure — Company Intelligence Demo

A single-page, executive-style company intelligence overview built from the supplied fictional filing dataset.

## Run locally
1. Open this folder in Visual Studio Code.
2. Install the Live Server extension if needed.
3. Right-click `index.html` and choose **Open with Live Server**.
4. Keep `filings.json` in the same folder as `index.html`, `style.css`, and `script.js`.

Do not open `index.html` by double-clicking it. The page uses `fetch()` to load `filings.json`, which requires a local web server.

## Files
- `index.html` — page structure and content
- `style.css` — responsive visual design
- `script.js` — filing processing, chart, search and export
- `filings.json` — original fictional filing records

## Data handling notes
- Currency values are standardised to ₹ lakh using the unit stated in each accounts filing.
- Revised FY2021–22 accounts are used for the main financial series; the original filing remains in the register.
- The missing FY2020–21 period is shown as unavailable, not zero.
- Duplicate S1081 rows are preserved in the filing register.
- The FY2023–24 revenue movement is flagged for verification, not silently corrected.
- The loan filing-date inconsistency is described as a date observation only.

All company details and figures are fictional. This demo is not a credit, legal, investment or due-diligence opinion.
