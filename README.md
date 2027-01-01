# TTU Cost Estimator — public portfolio demonstration

This static HTML/CSS/JavaScript application illustrates tractor–trailer transport cost estimation. Presets for 20–24 MT and 30–35 MT are **fictional, independently chosen sample inputs**, not real client schedules, quotations, current market values, or statutory rates. The public tool is a generic planning model, not an approved commercial quotation engine.

## Run
Use a static web server (e.g. `python3 -m http.server 8000`), then open `http://localhost:8000`. The browser loads `index.html`, `style.css`, and `script.js`, with calculations isolated in `engine.mjs` and browser-history parsing in `history.mjs`. No npm installation, server API, credentials or external data are needed.

## Test
```sh
node --test
```

The `Estimator checks` GitHub Actions job runs the tests above and JavaScript
syntax checks on pull requests targeting `main` and pushes to `main`. It needs
no secrets, dependencies, or build step. Use a feature branch and pull request,
review the automated results and independent review findings, and leave the
final merge decision to the repository owner. The PR checklist is guidance, not
a branch-protection or AI-review configuration.

## Explain the design
- Model inputs are controlled by a schema (label, unit, allowed range, required integer/decimal precision). The sample presets are data, not constants embedded in equations; every key financial input can be replaced.
- `validate` checks finite, nonnegative values, positive denominators, range constraints, two decimal places, and the vehicle-life constraint. It returns all invalid fields.
- `calculate` accepts validated input, builds the yearly loan/asset schedule, computes individual cost components, and derives total cost, markup, illustrative tax and quote/km.
- Capital purchase cost is tractor + trailer + accessories. Running cost uses depreciation and **loan interest only** (not principal) to avoid double-counting capital recovery. The reported repayment schedule shows principal separately.
- Diesel usage = annual km / km per litre. Annual maintenance uses opening vehicle value × editable rate. Crew wages use daily wage × work days × headcount; configurable wage escalation, PF cap, ESI threshold and alternative cover are explicitly modeled. Eligibility is compared in integer paise, while cost calculations use full intermediate precision. These are illustrative rules, not a payroll compliance engine.
- All displayed INR and exported monetary amounts use two decimal places. Intermediate calculation keeps precision; totals are rounded at display/export. As a result, separately rounded amounts may differ from the rounded total by a few paise.
- The latest 20 scenarios are stored only in this browser's localStorage (no IndexedDB or server database). The history parser validates and filters malformed records. Tabs refresh their history when storage changes, and saving reads the latest stored list first to prevent a stale tab from overwriting prior saves (simultaneous writes are not a transactional database). CSV includes assumptions, full component breakdown and the financing/asset schedule; formula-like text is escaped. The print view can be saved as PDF.
- The public demo's formulas are intentionally simplified and do not reproduce any internal reference model or statutory/contractual policy. Prior project versions are not a source of demo inputs. A real estimate requires independently verified cost data, policies, tax treatment and approvals.

## Future improvements
Add user-approved assumption imports with version and provenance, independent business-rule review, comparative scenarios and validated financial export. Real deployment may use a properly authenticated server and audit log; this static demo deliberately avoids collecting user/client records.

## Interface

The public app uses a compact workspace layout inspired by common accounting and cost-reporting software: an estimate builder, live quotation summary, cost report, calculation guide and browser-local scenario history. The layout adapts to phone screens. UI state changes do not change the calculation engine or the sample-input policy. All four input groups and reports appear in the print layout.

Navigation and reporting reference: [Zoho Books navigation guide](https://www.zoho.com/in/books/help/getting-started/navigating-zoho-books.html), [Zoho Books report management](https://www.zoho.com/us/books/help/reports/manage-reports.html), and [QuickBooks Online manual](https://quickbooks.intuit.com/oidam/intuit/sbseg/en_us/quickbooks-online/pdfs/QuickBooks-Priority-Circle-Online-Manual.pdf#page=20). No brand assets or proprietary layouts are copied.

### Full dashboard layout
The interface restores the multi-module navigation, familiar navy/orange dark mode and light-mode toggle, main dashboard, live cost distribution chart, year projection, individual cost inputs and component charts, used-vehicle comparison, formula viewer, reports and saved projects. Each number and chart is computed from the same versioned educational engine; the old internal reference schedules and confidential values are not restored. Search filters the existing fields, while validated per-preset defaults and colour preference stay in local browser storage. Both full and section-only print layouts remain tied to the same estimate. Use the fictional presets to start, or supply independently approved inputs.
