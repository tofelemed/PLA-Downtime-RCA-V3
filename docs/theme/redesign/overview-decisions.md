# Overview section (pages 39–42): decisions for the owner

Date: 14 Nov 2026. Mode: propose and stop. The owner said on 13 Nov 2026 (D21): "Overview 39–42, then the rest".

**Owner answer, 14 Nov 2026 (plan.md D22): "Approve all recommended (Recommended)"**, the backend changes included.

**Proposals:** each page folder under `docs/theme/redesign/pages/` holds:
- `what-goes-what-stays.md`: the map, the Asks and the Rulings;
- `sme-check.md`;
- `sample.html`;
- `build-tasks.md`: assumes the Recommended answers.

**Evidence:**
- before shots: `evidence/pages/39-dashboard/before/`, `40-reports/before/` and `41-pending-approvals/before/` (HDPE-TRAIN, every role, three widths, day and night), and `evidence/pages-demo/…/before-demo/`;
- the approval detail, on the demo plant only: `evidence/pages-demo/42-approval-detail/before-demo/`;
- sample renders: `evidence/overview-samples/NN-…-1440.png` and `-390.png`.

Every rule learned on pages 1–38 is already in the proposals and is not asked again.

## Cross-page rulings (controller)

- **C-1 Eyebrow:** "Overview", the sidebar section name, on pages 39–42. The approval detail's card helps read under the page's own name.
- **C-2 One count everywhere:**
  - the periods the Dashboard counts are the periods My work, Month close and the reminders count (D21: covered by an approved plan, or by a declared unit's declared target);
  - on a declared plant, capacity and OEE figures read page 5's "Not available: this plant declares its losses, so capacity figures are not computed", on the Dashboard and in every report.
- **C-3 Build order once approved:** parallel worktrees: 39 → 40 (they share the declared-plant rule), and 41 → 42 (they share the "What changes" decision view).
- **Backend work inside the Recommended answers** is marked **backend**. "Approve all recommended" approves it too, each change with its own tests.

## Asks per page

### 39 Dashboard (`/dashboard`)
1. The plan tiles say "Shortfall", "Explained loss" and "Unexplained", but are not the accounting statement's figures. What should they be called? → **Keep the figures and the trend, renamed** Plan · Actual · Below plan · Explained by causes · Not explained by a cause, with the formula in the card help.
2. HDPE-TRAIN is a declared plant, yet the Dashboard shows "OEE 92.4 %" from one computed day, while PLA › OEE (page 5) says capacity figures are not computed. What should the OEE card show? → **Page 5's not-available line**, and no OEE request. One answer covers 40.1.
3. The Reconciliation card counts every period ("Overdue 40" on HDPE-TRAIN), while My work says "Nothing waiting for you". Which periods? → **The same periods the work lists count** (D21), the rest named once ("n periods no approved plan covers are not counted · Plans ↗"). **Backend**; page 6 changes with it.
4. "Effectiveness pending" opens nothing. Should it open a list? → **Yes**: a filter on the actions list (**backend**), one more chip on RCA analysis › Actions (page 18), and the tile drills to it.

### 40 Reports (`/reports`)
1. *(see 39.2)* Capacity figures in reports on a declared plant (OEE by day, the daily OEE card and Capacity column, the monthly waterfall on the capacity ledger, the scorecard's OEE / Utilisation / Capacity lost, the rate-loss Performance column)? → **Page 5's not-available line in each place**, and the Monthly statement's waterfall on the plan ledger.
2. Reports opens on "OEE and downtime", whose OEE card is empty on a declared plant. Which report first? → **Daily production**.
3. The Shift handover is written for operators, who cannot open Reports. Should omid reach it? → **Yes, as their only report**: no money, and the server already lets event writers add notes.

### 41 Pending approvals (`/approvals`)
1. The header and sidebar count only what the reader can decide. Which records should the inbox open on? → **"Only what I can decide" on by default**. Turning it off shows every record of the reader's roles, kept in the URL as `?decidable=0`.

### 42 Approval detail (`/approvals/:kind/:id`, all 26 kinds)
1. What should the page show for a record that is no longer pending? → **A read-only decision record**: who decided, when, the outcome, the reason and the self-decision flag. This needs a new read (**backend**). Until then, today's "No longer pending" notice moves inside the page frame with the record's own link.
2. Keep the raw record dump ("Record content", "Current record details", with ids and internal key names)? → **No**: "What changes" is the record. The decision dialog on a list row (page 41) shows "What changes" too. The record read stays for the stale-record check only.
3. Step through the inbox (‹ ›, and open the next record after a decision)? → **No steps**. After a decision, return to the inbox as it was left, with its filters and page kept.

## Defects the proposals fix (no decision needed)

- The Dashboard scrolls sideways at 390.
- The approval detail prints raw ids ("To unit 18d6b8a2-…"), eight decimals ("yield 0.98000000") and "(+00:00 UTC)" on every time.
- Reports' empty text leaked onto My work through a shared look setting (fixed with page 36); Reports keeps its own.

## Also open for the owner (from earlier sections)

- **RCA baseline corrections:** proposing a new correction overwrites an approved one and does not clear the stored results. Recommended: keep the approved correction until the new one is approved, and record the baseline used in both results (`plans/DECISIONS.md`, 13 Nov).
- **Tool leftovers:** four files in the git-ignored `.playwright-mcp/` folder, left by the proposal agents' render checks (`console-2026-11-13T20-10-23-780Z.log`, `page-2026-11-13T20-10-27-841Z.yml`, `console-2026-11-13T20-18-20-385Z.log`, `page-2026-11-13T20-18-21-620Z.yml`).
