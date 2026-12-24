# TTU Cost Estimator — public portfolio demonstration

This static HTML/CSS/JavaScript application illustrates tractor–trailer transport cost estimation. Presets for 20–24 MT and 30–35 MT are **fictional, independently chosen sample inputs**, not real client schedules, quotations, current market values, or statutory rates. The public tool is a generic planning model, not an approved commercial quotation engine.

## Run
Use a static web server (e.g. `python3 -m http.server 8000`), then open `http://localhost:8000`. The browser loads `index.html`, `style.css`, and `script.js`, with calculations isolated in `engine.mjs`. No npm installation, server API, credentials or external data are needed.

## Test
```sh
node --test engine.test.mjs
```

## Explain the design
- Model inputs are controlled by a schema (label, unit, allowed range, required integer/decimal precision). The sample presets are data, not constants embedded in equations; every key financial input can be replaced.
- `validate` checks finite, nonnegative values, positive denominators, range constraints, two decimal places, and the vehicle-life constraint. It returns all invalid fields.
- `calculate` accepts validated input, builds the yearly loan/asset schedule, computes individual cost components, and derives total cost, markup, illustrative tax and quote/km.
- Capital purchase cost is tractor + trailer + accessories. Running cost uses depreciation and **loan interest only** (not principal) to avoid double-counting capital recovery. The reported repayment schedule shows principal separately.
- Diesel usage = annual km / km per litre. Annual maintenance uses opening vehicle value × editable rate. Crew wages use daily wage × work days × headcount; configurable wage escalation, PF cap, ESI threshold and alternative cover are explicitly modeled.
- All displayed INR and exported monetary amounts use two decimal places. Intermediate calculation keeps precision; totals are rounded at display/export.
- Browser-only local storage keeps scenarios private to that browser. CSV includes assumptions and full component breakdown; formula-like text is escaped. The print view can be saved as PDF.
- The public demo's formulas are intentionally simplified and do not reproduce any internal reference model or statutory/contractual policy. Prior project versions are not a source of demo inputs. A real estimate requires independently verified cost data, policies, tax treatment and approvals.

## Future improvements
Add user-approved assumption imports with version and provenance, independent business-rule review, comparative scenarios and validated financial export. Real deployment may use a properly authenticated server and audit log; this static demo deliberately avoids collecting user/client records.

## Interface

The public app uses a compact workspace layout inspired by common accounting and cost-reporting software: an estimate builder, live quotation summary, cost report, calculation guide and browser-local scenario history. The layout adapts to phone screens. UI state changes do not change the calculation engine or the sample-input policy. All four input groups and reports appear in the print layout.

Navigation and reporting reference: [Zoho Books navigation guide](https://www.zoho.com/in/books/help/getting-started/navigating-zoho-books.html), [Zoho Books report management](https://www.zoho.com/us/books/help/reports/manage-reports.html), and [QuickBooks Online manual](https://quickbooks.intuit.com/oidam/intuit/sbseg/en_us/quickbooks-online/pdfs/QuickBooks-Priority-Circle-Online-Manual.pdf#page=20). No brand assets or proprietary layouts are copied.
