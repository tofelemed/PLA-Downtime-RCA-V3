### SME & functional check — Products (`/master-data/products`, `/master-data/products/:productId`, `/master-data/products/new`)

**Question the page answers:** Which products (grades) exist for this plant, which of them can enter its production profiles, plans and periods, and are their names, codes and units right?

**Readers and decisions:**
- bahram (master_data_admin) and admin:
  - create the grades before profiles, rates and plans are made (setup order: units → assets → products);
  - keep codes and units right;
  - retire grades no longer made.
- reza (manager_approver): may write products on the server but is refused by the page (Ask 47.2).
- sara (production_accountant), leila (production_engineer): see products only where they are picked (profiles, plans, periods). This page refuses them; their decisions depend on its availability rule: only plant products can be planned.
- farid, neda, omid: refused; they do not need it.
- darya / kamran (finance): read valuation on Profiles & rates and Valuation, not here. The product's legacy cost is not theirs to rely on (Ask 49.1).

**Basis:**
- `GET /v2/products?includeOrganization=true` (organization plus plant products), keyset pages of 20, `q` / `status` / `sort`; a single read adds the legacy cost.
- Writes by `MASTER_DATA_WRITERS`; availability on create only.
- No ledger, window, revision or valuation view on this page. The availability rule decides which products profiles and plans may use.
- The legacy standard cost is read by no calculation (DECISIONS 2026-10-09 "3.4 Legacy fields").
- Plant zone not used (no times).

Checked against the code (files in `what-goes-what-stays.md`) and the captures:
- `evidence/pages/49-products/before/`: admin at three widths, day and night; reza, sara, leila, farid, neda, omid refused;
- `product/before/`;
- `evidence/pages-demo/49-products/before-demo/`: the demo manager refused.

The page feeds loss accounting (products name profiles, rates, plans and period slices), so pla-sme applies. No stop or downtime figure is shown, so downtime-sme is not run.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | The list comes first; which products can be planned is behind an ⓘ. | fix | The list help says it (ruling 3); the band before the list (ruling 2) |
| U3 | Every element serves a named reader | The editable legacy standard cost serves nobody: no calculation reads it. | ask | Ask 49.1 |
| U4 | Work actions where the decision is made, by server role set | Create, edit and retire for master-data writers; manager approvers are refused although the server lets them write. | ask | Ask 47.2 |
| O1 | Question → answer → drill | List, then product. | pass | — |
| O2 | Statement rows in order | Not on this page. | pass | Not on this page |
| O3 | Scope stated once | "Organization and plant products" is said only in the ⓘ. | fix | Help "What it shows" (ruling 3) |
| O4 | Hands on in work order | The result dialog's "Next: …" after Create (DECISIONS 2026-10-22). | pass | Kept (page 47 ruling 3) |
| M1 | Labels match GLOSSARY | "Product", "Unit of measure", "Available to". | pass | — |
| M2 | Unit of measure once; amounts name their currency | Unit of measure per product. "Standard cost (unconfirmed)" has no currency. | fix | Help says the currency was never recorded; read-only (ruling 10, Ask 49.1) |
| M3 | Signs as sent | No signed figures. | pass | — |
| M4 | Basis on screen or in help | Which products profiles and plans can use; that availability cannot change; that the legacy cost is unused. Behind several ⓘ, partly unsaid. | fix | Rulings 3, 9 |
| M5 | Percentages name their whole | None. | pass | Not on this page |
| M6 | Same word, same field | "Available to" in column, text line and ⓘ (one field). | pass | One place on the product page: the band badge (ruling 6) |
| M7 | OEE / availability scope | Not on this page. | pass | Not on this page |
| M8 | Dates and zone | No dates shown. | pass | Not on this page |
| C1 | Every item of today in "what stays" | Columns, fields, hints, notes, dialogs and gates listed. The legacy cost becomes read-only (Ask 49.1); the create default goes (Ask 49.2). | ask | Asks 49.1, 49.2 |
| C2 | Warnings stay visible | "Changes apply to every plant of the organization." is behind an ⓘ. | fix | Visible line (ruling 8) |
| C3 | Identity checkable | Not a statement. | pass | Not on this page |
| C4 | Optional rows when non-zero | n/a. | pass | Not on this page |
| C5 | Export rules and disabled reasons | No export. "Save changes" says "No changes to save.". | pass | Kept |
| D1 | Every KPI links to its rows | No KPI. | pass | Not on this page |
| D2 | Drill keeps scope | Filters in the URL; the band's "Products ↗" returns as left. | pass | Ruling 6 |
| D3 | Figure without a target says why | n/a. | pass | Not on this page |
| D4 | Target total matches source basis | n/a. | pass | Not on this page |
| D5 | Event ↔ accounting links | n/a. | pass | Not on this page |
| S1 | Incomplete stated | n/a. | pass | Not on this page |
| S2 | Provisional | n/a. | pass | Not on this page |
| S3 | Empty names what is missing | "No product matches the search." / "No product with this status yet." | pass | Kept |
| S4 | Unknown "—" with reason | Unit of measure "—". | fix | "Not set" (ruling 4) |
| S5 | Mixed units or currencies | Each product its own unit; no totals. | pass | — |
| S6 | Declared mode | Products apply alike to declared and computed plants (declared periods name their product too). | pass | — |
| S7 | Mixed-regime window | n/a. | pass | Not on this page |
| S8 | Loading, one error, one Retry | Table error with Retry; product page friendly error with Retry. | pass | Ruling 12 |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Captures: admin works; the five others are refused. | pass | Eyebrow on the refusal (ruling 1) |
| R2 | omid: no money, layout reads | Refused; the legacy cost never reaches him. | pass | — |
| R3 | Approve / certify / submit by role sets | No approvals here (products are not maker-checker). | pass | — |
| R4 | Finance inputs not editable from analysis pages | A money value (legacy cost) is editable on a setup page, beside the valuation rates that are used. | ask | Ask 49.1 |

#### Owner decisions (one per "ask")

1. **Ask 49.1 (U3, C1, R4): The legacy "Standard cost (unconfirmed)" is editable, has no currency and is used by nothing. What should the page do with it?** — Recommended: **read-only, folded, and not typed on Create**.
   - A money figure that changes nothing should not be maintained beside the valuation rates that do (pla-sme invariant 13, SME V1).
   - It stays visible as history.
2. **Ask 49.2 (C1): A new product starts as "All plants of the organization", which profiles and plans cannot use, and the choice is permanent. What should Create start with?** — Recommended: **no preselection; the person chooses**. The choice is permanent and decides whether the grade can enter the plant's accounting.
3. **Ask 47.2 (U4)**, answered on page 47: manager approvers open and edit products, as the server allows.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| DECISIONS 2026-10-09 "3.4 Legacy fields": standard cost "unconfirmed legacy cost, D08 Q3", folded as unused | It stayed editable | Ask 49.1 |
| Products shared by the organization can be changed by any master-data writer of any of its plants | A plant-level writer changes a record every plant uses | A visible line (ruling 8); the rule itself is flagged in build-tasks, not proposed |
| Profiles and plans use only plant products (the ⓘ) | The create default produces products that cannot be planned | Ask 49.2 |

No point remains where no option could be recommended.
