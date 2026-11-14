# Build tasks — page 63 (Audit log: `/audit`, `/audit/:entryId`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 63.1 (a) an entry links its record's page where the type has one; Ask 63.2 (a) the list opens on changes, sign-ins, sign-outs and views behind the band's switch; Ask 63.3 (a) the request log becomes append-only (backend: the two v1 routes retired). With those answers, rulings 1–16 and `sme-check.md` are the build. If an Ask is answered otherwise: Ask 63.1 (b) drops L7 and the `record links` tests; Ask 63.2 (b) drops L4's switch and the complement filter; (c) replaces the switch with a three-view `ViewRow` (Changes · Sign-ins · Refusals); Ask 63.3 (b) or (c) drops B1 (no frontend change either way).

Can run in its own worktree (D18) beside pages 60–62.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No count in the browser: the Activity total, the per-action counts and the Work summary figures are the server's; the complement list of Ask 63.2 is built from the summary's own action keys, not counted.
- Requests and query keys stay; the URL keys `q`, `action`, `entity`, `from`, `to`, `view` stay; `signins=1` is added (Ask 63.2).
- Run Vitest from `D:/` (uppercase), by folder.

## Depends on

- Shared pieces already built: `PageHeader eyebrow`, `PageBand` with `second` and `summary` (the PLA two-line band), `ViewRow`, `PageFootStrip`, `Section framed` + `help` + `titleHidden`, `CardHelp`, `StackedCell`, `ExitGlyph`, `withReturnTo`, `DateRangeInput` (the band's period), the route `gateEyebrow`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| L1 | `src/features/audit/audit-page.tsx` | 139 → ~110 | `PageHeader eyebrow="Administration" title="Audit log"` (no actions); `ViewRow` "Entries · Work summary" on `?view=` (`useAuditView` kept); `AuditBand` (L3) with Export at its end on Entries; `ActivityCard` and `AuditEntries` move to L2 / L5; Entries view ends with `PageFootStrip` "Next: Work summary →" |
| L2 | `src/features/audit/components/activity-card.tsx` (new) | — → ~50 | `Section framed title="Activity" actions={Show charts} help={activityHelp(asOf)}`; body "2,206 entries in this period" (`number(total)`); charts lazy as today |
| L3 | `src/features/audit/components/audit-filter-bar.tsx` → `audit-band.tsx` | 54 → ~85 | `PageBand label="Audit scope" summary={bandSummary(…)} second={…}`: line 1 the period (`DateRangeInput`, window in force shown); line 2 (Entries) the search (placeholder and name "Search actions, records and details", `w-64`), Action and Record `FilterSelect` without visible labels (`w-48`), the switch "Include sign-ins and views" (Ask 63.2); `end`: `ExportAuditButton` (Entries only). Exported name `AuditFilterBar` kept as an alias for one release of tests, or renamed with its callers |
| L4 | `src/features/audit/model/audit-filters.ts` | 32 → ~60 | `SIGN_IN_ACTIONS = ['LOGIN', 'LOGOUT', 'READ']`; `toAuditFilters(values, summaryActionKeys)`: when `signins` is off and no action is picked, `actions` = the period's action keys minus `SIGN_IN_ACTIONS` (none left → the empty text); picking a sign-in action in the select shows it whatever the switch; `bandSummary(values, labels)` → "15 Oct – 14 Nov · All actions · All records"; `auditExportFileName` unchanged |
| L5 | `src/features/audit/components/audit-columns.tsx` | 31 → ~75 | `auditColumns({ formatDateTime, wide, recordLink })`: Time (full plant date and time, as today) · User · Action (neutral `StatusBadge`-look classification badge, R-1) · Record (L7's link with `ExitGlyph`, else text) · Summary (`title` = full text, "Not recorded" when none) · ›; narrow = one `StackedCell` column (ruling 8) |
| L6 | `src/features/audit/audit-entry-page.tsx` | 59 → ~70 | `PageHeader eyebrow="Administration" title="Audit entry"`; `PageBand label="Audit entry"` with `end`: "Audit log ↗" (outlined; the `back` address or `/audit`) and the record link (L7, flat); `Section framed title="Entry" help={entryHelp()}` with Time, User, Action, Record type, Summary ("Not recorded") |
| L7 | `src/features/audit/model/audit-record-links.ts` (new) | — → ~50 | `auditRecordLink(entityType, entityId)` → `{ to, label } | null` from one table of record types with pages (Investigation `/rca/:id`, ProductionPlan `/planning/plans/:id`, ProductionEvent `/events/:id`, Task `/tasks/:id`, User `/users/:id`, Unit `/master-data/units/:id`, Asset `/master-data/assets/:id`, Product `/master-data/products/:id`, CustomAttributeDefinition `/admin/attributes/:id`, …, the rest of the types the server writes from `audit-auto-log.config.ts`), gated by `canReachPath`; a type outside the table → `null` (Ask 63.1) |
| L8 | `src/features/audit/model/audit-help.ts` (new) | — → ~90 | `activityHelp(asOf)` (`ACTIVITY_INFO` with "plant days"), `entriesHelp()`, `entryHelp()`, `workSummaryHelp()` (`SCOPE_INFO` word for word and why the counts open no list) → `CardHelpContent`, eyebrow "Audit log" |
| L9 | `src/features/audit/work-summary.tsx` | 106 → ~110 | `Section framed` with one help each; `Counts` read the label maps (`TASK_STATUS_LABELS`, `TASK_PRIORITY_LABELS`, the RCA status and priority labels) joined by " · ", "None" when empty; card actions "Tasks ↗" / "RCA analysis ↗" when reachable (`canReachPath`) |
| L10 | `src/features/audit/components/export-audit-button.tsx` | 38 → ~36 | Drop the `title`; nothing else (the help says the limits) |
| L11 | `src/app/routes/administration.tsx` | (shared with page 60) | `gateEyebrow: 'Administration'` on `/audit`, `/audit/:entryId` |

Every touched file stays under 150 lines.

## Tests to write first

T1 — `src/features/audit/page63-audit-log.test.tsx` (new; `AuditPage` at `/audit` as SuperAdmin; fixtures: a summary for 15 Oct – 14 Nov with `total` 2,206, `byAction` LOGIN 1,904, LOGOUT 120, CREATE 98, UPDATE 72, DELETE 4, ACCESS_DENIED 8, `asOf`; entries: a plant settings change ("Changed plant settings of Marun HDPE: week start monday → saturday"), an access grant (UserScope), a task creation (`entityType` Task, `entityId` t1), a sign-in; plant zone Asia/Tehran)
- `header`: eyebrow "Administration", h1 "Audit log"; no button inside the `header` element.
- `view row`: the shared view row with "Entries" (current) and "Work summary"; Entries ends with "Next: Work summary →".
- `band`: a group "Audit scope"; line 1 holds the From and To fields showing 2026-10-15 and 2026-11-14; line 2 holds the searchbox "Search actions, records and details", comboboxes "Action" ("All actions") and "Record" ("All records"), the switch "Include sign-ins and views" (off), and "Export CSV" at the end; no `label` reading "Action" or "Record".
- `changes first` (Ask 63.2): the entries request carries `actions` CREATE, UPDATE, DELETE, ACCESS_DENIED and not LOGIN, LOGOUT or READ; turning the switch on sets `signins=1` and drops the `actions` filter; picking "Signed in" in the Action select requests `actions=LOGIN` with the switch off.
- `activity`: heading "Activity", body "2,206 entries in this period", "Show charts", "About this card: Activity"; the dialog says "plant days", not "UTC days".
- `entries card`: no visible heading (a screen-reader heading "Entries"); "About this card: Entries" holds "kept 30 days", "at most 10,000 rows" and "History".
- `wide row`: headers Time · User · Action · Record · Summary; Time reads "2026-11-14 13:11"; the Action badge has `data-tone="neutral"`; the task row's Record is a link "Task" to `/tasks/t1` with `[data-exit-glyph]` (Ask 63.1); the sign-in row's Record is text "User session"; an entry with no summary reads "Not recorded"; a long summary has its full text as `title`.
- `phone rows`: narrow → one column; a row's `StackedCell` holds the time, the user with the Action badge, the record and the summary.
- `row opens with back`: clicking the first row at `/audit?entity=Task` navigates to `/audit/e1?back=%2Faudit%3Fentity%3DTask`.
- `states`: an empty filtered list reads "Nothing was recorded for these filters."; a failed list shows its error and Retry, never the empty text.
- `refusal`: as `production_accountant` → eyebrow "Administration", title "Audit log", "Your roles in this plant do not include Audit log.".

T2 — `src/features/audit/page63-audit-entry.test.tsx` (new; `/audit/e1?back=%2Faudit%3Fentity%3DTask`)
- eyebrow "Administration", h1 "Audit entry" (not "Created · Task"); a group "Audit entry" ends with "Audit log" (`href` `/audit?entity=Task`) and "Task" (`href` `/tasks/t1`, exit glyph); the card "Entry" lists Time (full date), User, Action, Record type, Summary; a missing summary reads "Not recorded"; no id on screen (`assertNoRawId`).

T3 — `src/features/audit/model/audit-filters.test.ts` and `audit-record-links.test.ts` (new)
- `toAuditFilters` with the switch off / on / a picked sign-in action; no keys left → an empty `actions` that the page shows as the empty text; `bandSummary` texts.
- `auditRecordLink('RCA', 'c1')` → `/rca/c1`, `('Task', 't1')` → `/tasks/t1`, `('USER', 'u1')` → `null` (a session has no page), an unknown type → `null`; a link the reader may not open → `null` (`canReachPath`).

T4 — additions to `src/features/audit/work-summary-navigation.test.tsx`
- Status and priority counts read "Open 3 · In progress 2", "High 1 · Medium 2"; an empty list reads "None"; "Tasks" and "RCA analysis" links with the exit glyph; each card has one help button; "About this card: Tasks" says the counts cover records created in the chosen dates and why they open no list.

## Shared pieces to reuse (never copies)

`PageHeader`, `PageBand` (two lines, `summary`), `ViewRow`, `PageFootStrip`, `Section framed` + `titleHidden`, `CardHelp`, `StackedCell`, `ExitGlyph`, `withReturnTo`, `canReachPath`, `DateRangeInput`, `DebouncedSearchInput`, `FilterSelect`, `DataTable` and its pager, `usePlantDates`, `useNumberFormat`, the chart components as they are (D4-C), the label maps (`AUDIT_ACTION_LABELS`, `AUDIT_ENTITY_LABELS`, task and RCA status and priority labels), `assertNoRawId`.

## Existing tests and e2e specs to update

- `src/features/audit/audit-entry-page.test.tsx` (title and band), `work-summary-navigation.test.tsx` (counts' words, helps), `model/audit-counts.test.ts` (unchanged).
- `src/features/pla-analytics/reports/…` redirect test for `/reports?view=activity` → `/audit?view=work-summary` (unchanged; check it still passes).
- e2e `e2e/personas/admin-04-settings-audit.spec.ts`: ADM-06a (the admin's actions appear in `/audit`: they are changes, so the default list shows them), ADM-06b (with B1: SuperAdmin's `PUT` / `DELETE` refused too), ADM-06c (the table "Audit entries" keeps its accessible name); `e2e/audit-auto-log.spec.ts` (API only, unchanged); `e2e/a11y.spec.ts` (Audit log) if listed.

## Backend and data items flagged out of scope

- **B1 (Ask 63.3):** retire `PUT /audit-logs/:id` and `DELETE /audit-logs/:id` (`audit-log.controller.ts`); e2e ADM-06b; the route-guard allowlist test if it lists them.
- The retention period as a field of the summary (today the help states the owner's 30 days; a changed environment value would not show).
- An `excludeActions` filter on `GET /v2/audit-logs` and the export, should the complement list of Ask 63.2 grow long (today the summary lists at most a few dozen action keys).
- The record's name in the entry (the view sends the type and id; the label lives inside the stored text): a server field would let the link read "Task · Replace seal".
- Neighbour reads for ‹ › steppers on the entry page (not proposed).
