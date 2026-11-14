# Page 63 — Audit log (`/audit`, `/audit/:entryId`): what goes, what stays

Proposal, 2026-11-14. **Propose and STOP** (plan.md D23). The audit log is the plant's record of who changed what, and when. Every change to what is recorded, what readers see by default, where an entry leads or who may read it is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with:
  - `?view=entries` (default) · `summary` (Work summary) · `entry` (one entry);
  - `&signins=1` (Ask 63.2's switch on: the list as today), `&charts=1` (the Activity charts open), `&state=empty | error`, `&as=admin` (default) · `reza` · `leila` (no access);
  - `&help=activity | entries | entry | summary`, `&w=390`, `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme where it applies, with an audit-trail check: what is recorded, by whom, kept how long, readable by whom, changeable by whom).
- Build list: `build-tasks.md`.

Figures. The before shots are in `evidence/pages/63-audit-log/before/` (HDPE-TRAIN: admin at 1440 / 1000 / 390, day and night; `role-<user>.png`), `entry/before/` (one sign-in entry at 1440 and 390) and `evidence/pages-demo/63-audit-log/before-demo/` (the demo manager). Read from the shots: HDPE-TRAIN "Activity 2,206" for 2026-10-15 – 2026-11-14 and the first pages all "Signed in · User session · User logged in" (the personas' test sign-ins); the entry "Signed in · User session", Time 2026-11-14 08:07, User Omid; the demo plant "Activity 1,460", Jonas Weber's sign-ins, times in UTC. The change entries of the default sample (plant settings, an access grant, a task, a plan, a delegation) are **illustrative**, built from the server's summary rules (`audit-entry-v2.view.ts` `readableSummary`, `settings-change.ts` `changeSummary`, DECISIONS 2026-10-21) and the label maps. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- the routes `src/app/routes/administration.tsx`: `/audit`, `/audit/:entryId` (menu gate `canViewAuditLogs` through `withMenuGates`); `/reports?view=activity` redirects to `/audit?view=work-summary` (DECISIONS 2026-10-17);
- `src/features/audit/audit-page.tsx` (`AuditPage`, `useAuditView`, `AuditScreen`, `ActivityCard`, `AuditEntries`, `ACTIVITY_INFO`, `optionsOf`), `audit-entry-page.tsx` (`EntryDetail`), `work-summary.tsx` (`WorkSummary`, `WorkItems`, `Counts`, `DayChart`, `AuditActivity`, `SCOPE_INFO`);
- `components/`: `audit-columns.tsx` (`auditColumns`, `actionLabel`, `entityLabel`), `audit-filter-bar.tsx`, `audit-charts.tsx`, `export-audit-button.tsx`; `model/audit-filters.ts` (`toAuditFilters`, `auditExportFileName`), `model/audit-counts.ts` (`labelledCounts`);
- `src/api/v2/queries/administration-audit.ts` (`useAuditPage`, `useAuditSummary`, `useAuditEntry`, `fetchAuditCsv`), `activity-summary.ts`;
- shared: `admin/shared/admin-card.tsx`, `page-gate.tsx`, `use-plant-dates.ts`, `use-url-filters.ts`, `filter-select.tsx`, `ux-kit/date-inputs` (`DateRangeInput`), `DebouncedSearchInput`, `DataTable`, `components/reports/ReportCharts`, `pla-analytics/charts/series-chart`; labels `AUDIT_ACTION_LABELS`, `AUDIT_ENTITY_LABELS`, `resolvedActorText`, `humanize`.

Server:
- `GET /v2/audit-logs` (`AUDIT_READERS`: SuperAdmin, OrgAdmin, TenantAdmin, manager_approver; the acting plant only), keyset newest first; filters `from`, `to`, `q`, `actions[]`, `entityTypes[]`; each entry: id, timestamp, actor id and name (directory name, else the name the client recorded, else none), action, entity type and **entity id**, a one-line summary (the technical tail and ids left out), and the stored details (`audit-entry-v2.view.ts`);
- `GET /v2/audit-logs/summary`: total, by action, by record type, by **plant-local day** (default site's zone, else the plant's, else UTC), as of;
- `GET /v2/audit-logs/export`: CSV of the filtered entries, at most 10,000 rows, ISO / UTC times plus "Time (plant)", formula neutralization (DECISIONS 2026-10-12, 2026-10-21);
- `GET /v2/reports/activity-summary`: investigations and tasks created in the window (by status, priority, day; open; overdue), and audit counts for audit readers;
- what is written (`audit-auto-log.interceptor.ts`, `audit_logs`): every mutating request, as "<ACTION> <Type> "<label>" via API <method> <path>" against the record (a sub-resource write against its parent, DECISIONS 2026-10-11); sign-in and sign-out by the session service; refused requests; reads of raw deliveries (`@AuditRead`); plant settings, plant edits and branding by their services with "from → to";
- **kept 30 days** (owner 2026-10-14: `AUDIT_REQUEST_LOG_RETENTION_DAYS`);
- record trails (period workflow, approvals, RCA field history: the append-only `audit_log` table, with from, to, reason and hashes) are separate and show on each record's History, not here;
- the v1 routes `PUT /audit-logs/:id` and `DELETE /audit-logs/:id` are **open to SuperAdmin** (`audit-log.controller.ts`; e2e ADM-06b "SuperAdmin edit is possible").

| Region | Controls and content |
|---|---|
| Header | h1 "Audit log"; right: "Export CSV" (outline, export icon; `title` "At most 10,000 rows; times in UTC"; Entries view only) |
| Views | shadcn pill tablist "Entries · Work summary", `?view=work-summary` |
| Filters | One row, labels above, 36 px: "Search actions, records and details", "Action" ("All actions" + the period's actions as words), "Record" ("All records" + the period's record types), "From" and "To" (plant-format date entries with calendar buttons; default the last 30 days, rolling). The Work summary view shows From and To only. URL keys `q`, `action`, `entity`, `from`, `to`, `view` |
| Card "Activity" | h2 + the period's total ("2,206") + ⓘ (`ACTIVITY_INFO`: "Entries per day (UTC days), by action and by record type in the selected period. Search, action and record filters apply to the entries list and the export only."); "Show charts" / "Hide charts" (outline) → three charts: By day (line), By action (bars), By record type (bars); "Nothing was recorded in this period." |
| Card "Entries" | h2 "Entries"; compact table Time ("2026-11-14 13:11", plant time) · User · Action (outline badge "Signed in") · Record ("User session") · Summary (muted, one line, truncated; "—") · › ; a row opens `/audit/:id`; "Rows per page 20", « ‹ "1–20" ›; empty "No entries" / "Nothing was recorded for these filters."; loading; error with Retry |
| Work summary | Cards "Investigations" and "Tasks" (each: count + ⓘ `SCOPE_INFO`; "12 created · 5 still open · 2 past their target date / overdue"; "Status" and "Priority" as outline badges "Open: 3" from humanized keys, "—" when none; a bar chart of creations by day), "Audit activity" (audit readers: count + ⓘ, bar chart by day, two tables by action and by record type) |
| Entry page | Breadcrumb "Audit log › Signed in · User session"; h1 "Signed in · User session"; unframed section "Entry": Time ("2026-11-14 08:07"), User, Action, Record type, Summary ("—" when none). No link to the record |
| Foot strip | None |

### By role (code read; the before shots confirm each persona)

| Persona (role) | What they see |
|---|---|
| admin (SuperAdmin) | the page, both views, Export CSV; every entry of HDPE-TRAIN |
| reza (manager_approver) | the same page (audit reader) |
| sara, leila, farid, neda, omid | "Audit log · No access · Your roles in this plant do not include Audit log." (route gate; narrow, no eyebrow) |
| TenantAdmin, OrgAdmin (no persona) | the page, their plant only |

- Plants: the demo plant's times read in UTC (no plant time zone, D16); its manager reads the same page.
- Money: none in the entries; Work summary shows counts only.

### Items hidden today

- **Which record an entry is about**: the entity id is sent, but the entry names only the record type ("Task", "Investigation") and links nowhere (Ask 63.1).
- **Sign-ins drown the changes**: 2,206 entries in 30 days on HDPE-TRAIN, the first pages all sign-ins (Ask 63.2).
- **The log can be edited and deleted** by a SuperAdmin through two v1 routes no screen uses (Ask 63.3).
- **How long entries are kept** (30 days) and what is recorded (every change made through the app, sign-ins and sign-outs, refused requests, reads of raw deliveries).
- That record histories (periods, approvals, investigations) keep their own trail on each record.
- That days in the charts are plant days (the ⓘ says UTC days, which is wrong).
- The export's limits and its two time columns (a `title` on hover, which says "times in UTC" only).
- The full summary of a long entry (truncated, no hover text).
- The counts' "as of" time (sent, not shown).

### Repetitive text

- h1 "Audit log", tab "Entries", h2 "Entries", caption "Audit entries".
- Labels above controls that name themselves ("Search actions, records and details" is also the placeholder; "Action" above "All actions"; "Record" above "All records").
- A sign-in reads "Signed in" · "User session" · "User logged in": three words for one fact on every row (the summary is the server's).
- The entry page: breadcrumb and h1 "Signed in · User session", then Action "Signed in" and Record type "User session" again in its list.
- The Activity total beside the title as a bare number.

### Defects found while reading

1. "Export CSV" sits in the header (owner header rule).
2. The views are the pill tablist (shared `ViewRow` for in-page views), with no foot strip.
3. The filters are labelled, in one row above the cards, not a band; the period is not stated as the page's scope.
4. Cards carry ⓘ toggletips (D10); the entry page's section is unframed (X20).
5. The Activity ⓘ says "UTC days"; the server counts plant days.
6. The Action badge is an outline badge with no defined tone (classification: one neutral badge, R-1).
7. "—" for a missing summary (absence words).
8. A truncated summary has no full text on hover or for screen readers (design system §13 rule 15).
9. At 390 the six-column table scrolls sideways inside its box (cut at "Action"); X16.
10. Work summary badges show humanized stored keys ("In progress: 2" from `in_progress`, priorities likewise) instead of the label maps' words, and "—" for none.
11. Opening an entry and coming back loses the filters (the breadcrumb goes to bare `/audit`).
12. The refusal has no eyebrow (UI review 9.17).
13. The export's `title` says "times in UTC"; the CSV also carries plant time.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | "Export CSV" in the header | The band's far end (ruling 3) |
| 3 | Labels above the filters | The band's unlabelled controls, named by their placeholder and options (ruling 3) |
| 4 | ⓘ toggletips, h2 "Entries" | One help button per card; the Entries card is titled by the view row (rulings 5, 6) |
| — | The entry page's breadcrumb, and its h1 repeating Action and Record type | The band's "Audit log ↗"; the title "Audit entry" (ruling 10) |
| 13 | The export's `title` | The Entries help (ruling 6) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + Export → eyebrow "Administration" + "Audit log" (ruling 1) |
| 2 | Views | Pill tablist → `ViewRow` "Entries · Work summary", `?view=` kept, foot strip "Next: Work summary →" (ruling 2) |
| 3 | Filters | One labelled row → the band: line 1 the period, line 2 search, Action, Record (and Ask 63.2's switch); Export at the far end; one summary button below 640 px (ruling 3) |
| — | Default list | Every entry → changes first; sign-ins, sign-outs and views behind one switch (**Ask 63.2**) |
| 4 | Activity | Bare total + ⓘ → "2,206 entries in this period" inside the card, "Show charts", one help; the help says plant days (ruling 4) |
| 6 | Action badge | Outline → neutral classification badge (ruling 7) |
| — | Record cell and entry page | Type only → the record's page linked with the exit glyph where it has one (**Ask 63.1**) |
| 7 | Absent summary | "—" → "Not recorded" (ruling 7) |
| 8 | Truncated summary | No hover → the full summary on hover and for screen readers (ruling 7) |
| 9 | Phones | Sideways table → stacked rows (ruling 8) |
| 11 | Opening an entry | `/audit/:id` → `/audit/:id?back=<list address>`; "Audit log ↗" returns there (ruling 9) |
| 10 | Work summary words | Humanized keys, "—" → the status and priority words of the label maps, "None" (ruling 11) |
| 12 | Refusal | No eyebrow → eyebrow "Administration" (ruling 13) |

## What stays

- The routes and their gate (`canViewAuditLogs` = the server's audit readers), `/reports?view=activity` → `/audit?view=work-summary`, the wide width of the list, the default width of the entry page.
- Every request and query key: the entries (keyset, newest first, 20 per page, the shared pager "Rows per page"), the summary, the entry, the activity summary, the CSV export; the URL keys `q`, `action`, `entity`, `from`, `to`, `view`; the rolling 30-day default; the summary's scope (period only: search, action and record filter the list and the export).
- Every column and its order: Time (the full plant date and time: an audit trail keeps the full date), User ("Unknown user" when no name), Action, Record, Summary, the open chevron; row opening by click and keyboard (`rowLabel` "Open entry: …").
- The Activity charts as designed (D4-C): By day, By action, By record type, loaded only when opened; "Nothing was recorded in this period."
- The export: the filtered entries, at most 10,000 rows, the file name `traverse-forge-audit-log-<from>-to-<last day>.csv`, the busy state, the refusal toast.
- Work summary: the period band, the cards Investigations, Tasks and Audit activity (audit readers only), their counts, their words ("created", "still open", "past their target date", "overdue"), the charts and the two count tables; "Nothing was recorded in this period."
- The entry page's facts: Time (full date), User, Action, Record type, Summary; no ids or raw details on screen (cleanup 25 Oct 2026).
- Sizes and density (D2-2).
- Names read by tests: h1 "Audit log", the table "Audit entries", test ids `audit-filters`, `audit-activity`, `audit-entries`, `report-work-summary`, `report-rca-summary`, `report-task-summary`, `report-audit-activity`.

## Asks for the owner (Recommended answers marked)

1. **Ask 63.1 (owner): An entry names its record type ("Task", "Investigation") but not the record, and links nowhere, although the record's id is sent. Link the record's page?**
   - Options:
     - (a) the Record cell and the entry page's band link the record's own page where the type has one: investigation → `/rca/:id`, production plan → `/planning/plans/:id`, production event → `/events/:id`, task → `/tasks/:id`, user → `/users/:id`, unit → `/master-data/units/:id`, custom attribute → `/admin/attributes/:id`, and the rest of the record types the server writes (`audit-auto-log.config.ts`), each through its existing route, with the exit glyph and the reader's own access deciding what opens. A type with no page stays text. A deleted record opens that page's own "not found". The screen still shows names, never the id.
     - (b) no link, as today.
   - **Recommended: (a).**
   - Why: "who changed what" leads to the what (every figure links its rows, pla-sme D1). Nothing new is recorded or requested: the id is in the view, and the 25 Oct cleanup kept ids off the screen, not out of links. It adds drill destinations.
   - Cost if wrong: a table of link targets to keep up to date with new record types.
2. **Ask 63.2 (owner): On HDPE-TRAIN the first pages of the last 30 days are all sign-ins (2,206 entries). Open the list on changes, with sign-ins behind a switch?**
   - Options:
     - (a) the list and the export open on changes: sign-ins, sign-outs and recorded views are left out until the band's switch "Include sign-ins and views" is on, or the Action select picks one of them (frontend: the request sends the period's other actions, which the summary already lists). `&signins=1` keeps the switch on in the URL. The Activity card keeps counting every entry of the period, as today (its By action chart shows the sign-ins).
     - (b) every entry, as today.
     - (c) a view row "Changes · Sign-ins · Refusals" (three lists).
   - **Recommended: (a).**
   - Why: the page answers "who changed what, and when" (its sidebar description). Sign-ins matter for security reviews, and one switch shows them; nothing is hidden for good. It changes what readers see by default.
   - Cost if wrong: a reader looking for sign-ins turns the switch on once.
3. **Ask 63.3 (owner; backend): A SuperAdmin can edit and delete audit entries through two v1 routes (`PUT /audit-logs/:id`, `DELETE /audit-logs/:id`) that no screen uses. Make the log append-only?**
   - Options:
     - (a) retire both routes: only the 30-day retention job deletes entries, as for the record trails (`audit_log`, whose UPDATE is already refused). e2e ADM-06b then expects SuperAdmin to be refused too.
     - (b) keep them, and record every edit or delete of an entry as an entry of its own.
     - (c) as today.
   - **Recommended: (a).**
   - Why: a trail its readers can rewrite is not evidence (ALCOA+: original and enduring). The v1 retirement of 15 Oct 2026 kept `/audit-logs` only for e2e and persona specs. It is a change to what is recorded and who may change it.
   - Cost if wrong: SuperAdmin loses a correction tool no screen offers; a wrong entry stays until retention removes it.

## Rulings

1. **Ruling: the header is the eyebrow "Administration" and the title "Audit log"; on an entry, the title "Audit entry".** — Owner header rule. — Cost if wrong: one word.
2. **Ruling: the two views are the shared `ViewRow` "Entries · Work summary" in that order (`?view=work-summary`; Entries = no key, as today); the Entries view ends with the foot strip "Next: Work summary →".** — In-page views use `ViewRow` (shared rule); two distinct questions (who changed what; what work was created); DECISIONS 2026-10-17 keeps Work summary here. — Cost if wrong: none.
3. **Ruling: the filters become the page's band "Audit scope", following the PLA band: line 1 the period (the shared plant-format From – To fields with their calendar buttons, the window in force shown, X23, design system §13 rule 14); line 2 the search (placeholder "Search actions, records and details", accessible name the same, `w-64`), the Action select ("All actions", `w-48`), the Record select ("All records", `w-48`) and, with Ask 63.2 (a), the switch "Include sign-ins and views"; at the far end "Export CSV" (outline, export icon; Entries view only). Work summary shows line 1 only. Below 640 px the band folds into one summary button ("15 Oct – 14 Nov · All actions · All records").** — Owner band rule (scope first, before the figures); X2; 13.2. — Cost if wrong: the filters move back into one row.
4. **Ruling: Activity is a framed card: its head holds "Show charts" (outline) and the help; its body says "2,206 entries in this period" (the server's total, its only place) and, when opened, the three charts as designed.** — Each fact once (the total appears nowhere else, the pager has none); D4-C (charts keep their design). — Cost if wrong: none.
5. **Ruling: one help button per card (D10), every dialog's eyebrow "Audit log":**
   - "About activity": `ACTIVITY_INFO` corrected to plant days ("Entries per day (plant days), …"); the counts' "as of" time; that the counts follow the period only.
   - "About the entries": What it shows (every change made through the app to this plant's records, sign-ins and sign-outs, refused requests and reads of raw source deliveries; each with who, when and the record; newest first, 20 per page); Kept for (entries older than 30 days are deleted, owner 14 Oct 2026); Record histories (periods, approvals and investigations keep their own trail, with reasons, on the record's History); Export (the filtered entries as CSV, at most 10,000 rows, with UTC and plant times); Who reads it (plant and organization administrators, super administrators and manager approvers, for this plant only).
   - "About the entry" on the entry page: each fact in one line; what a summary holds.
   - "About work summary": `SCOPE_INFO` word for word; why its counts open no list (ruling 12).
   - No "server", no codes. — D10; hidden items above. — Cost if wrong: long dialogs.
6. **Ruling: the Entries list is a framed card without a visible title (the view row names it; a screen-reader heading "Entries"); its head holds the help button only.** — "A card under a view row whose label already names it may go titleless" (shared rule); page 36 ruling 4. — Cost if wrong: none.
7. **Ruling: the cells: Time keeps the full plant date and time ("2026-11-14 13:11", the plant's calendar and digits); Action is one neutral classification badge with its word; Summary keeps one line with the full text as its `title` and in the row's accessible name, "Not recorded" when the entry has none.** — The brief: history views keep the full date; R-1; absence words; design system §13 rule 15. — Cost if wrong: none.
8. **Ruling: below 640 px each entry is one stacked row (`StackedCell`): line 1 the time; line 2 the user and the Action badge; line 3 the record (linked with Ask 63.1 (a)); line 4 the summary.** — X16; defect 9. — Cost if wrong: none.
9. **Ruling: a row opens `/audit/:id?back=<the list's path and query>` (`withReturnTo`); the entry's "Audit log ↗" returns there.** — Shared rule (keep the navigation context); defect 11. — Cost if wrong: one query parameter.
10. **Ruling: the entry page: header "Audit entry"; a band whose far end holds "Audit log ↗" (outlined, main exit) and, with Ask 63.1 (a), "<record type> ↗" (flat); one framed card "Entry" with the help and the facts Time (full date), User, Action, Record type, Summary ("Not recorded" when none); no ‹ › steppers (the server has no read of an entry's neighbours).** — Header and band rules; X20; each fact once (the title no longer repeats Action and Record type). — Cost if wrong: the old title returns.
11. **Ruling: Work summary keeps its cards and figures; the status and priority counts read the label maps' words ("In progress 2", "High 1"), joined by " · " in one line each, "None" when empty; each card is framed with one help.** — Labels, not stored keys; absence words; X20. — Cost if wrong: none.
12. **Ruling: Work summary's counts open no list: the Tasks and RCA lists do not filter by creation date, so their totals would differ; the help says so (pla-sme D3: a figure without a target says why). Each card's head carries its list's exit, flat with the glyph: "Tasks ↗", "RCA analysis ↗", shown to readers who may open them.** — Owner drill rule, with the reason when a drill cannot match; links to existing pages only. — Cost if wrong: two links.
13. **Ruling: both routes refuse with the page header pattern: eyebrow "Administration", title "Audit log", at the page width, the text unchanged.** — UI review 9.17. — Cost if wrong: none.
14. **Ruling: the empty and error states stay ("No entries" / "Nothing was recorded for these filters."; "Nothing was recorded in this period."); a failed request shows its error and Retry, never the empty text.** — Design system §13 rule 12. — Cost if wrong: none.
15. **Ruling: who reads the log does not change (the server's audit readers, the acting plant only); Export stays open to every reader of the page.** — No access change is proposed beyond Ask 63.3. — Cost if wrong: none.
16. **Ruling: shared changes said once: `Section framed` replaces `AdminCard` (page 60 ruling 21); `ViewRow`; the band; the route `gateEyebrow`.** — Owner rule "change everywhere and say so". — Cost if wrong: none.
