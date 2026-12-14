# P03 — Reliability › RCA analysis: deep analysis (Traverse Forge)

Status: analysis and proposal only, nothing built. Sample: `docs/theme/cpa-reshape/P03-rca-analysis.html`.
Read on 14 Dec 2026, branch `ui/cpa-reliability` (= main). Live pages checked on a private dev server (:8097 → API :4004, HDPE-TRAIN) as admin, farid, reza, maryam, leila, omid, sara, shirin, neda. Read-only: every non-GET call was blocked in Playwright (one blocked `POST /v2/exports` from an accidental Export PDF click; nothing was saved).

Scope: `/rca` (Investigations · Actions · Recommended), `/rca/new` (standalone, `?eventId=`, `&mode=existing`, `&lossLineId=`), the workspace `/rca/:caseId/*` with every tab, sub page, dialog and form, and every way in (event "Investigation" button and dialog, Recommended tab, period loss lines, Downtime Pareto and bad actors, Reliability › Bad actors / Recurring causes / Cause portfolio, My work › RCA actions, RCA closure approvals, notifications, tasks, knowledge base). Code: `src/features/rca/` (pages, case, actions, links, components, model, recommendations), `src/app/routes/reliability.tsx`, server `rca-case/`, `domain/rca/`, `v2/rca/` (read only). Domain authority: `rca-sme` skill.

---

## 0. The one-paragraph finding

RCA analysis is the only big section still on the pre-P01 frame: eyebrow + title, two-line filter band, status chips that repeat the Status filter, and a workspace whose title is the word "Investigation". The deeper problem is the **flow**. The chain an investigation must keep readable — *why this case → what we know → what we will do → did it work* — is cut across six tabs, and the screen that tells the user what to do next is a **browser-computed guide** that contradicts the server: on "Pelletizer knife wear" (Analysis) the guide ticks *Analysis done — Root cause written down* while the server refuses acceptance because "a minor investigation needs a 5-Why or fishbone or logic tree or fault tree with content"; on the closed "Reactor R1" case the guide still shows *Definition open* and *Data collection open*. The workflow itself sits in a long side card with two always-open text boxes (residual risk and reason) and moves that are disabled until you type in the right one. The data shows the consequence: all four HDPE-TRAIN investigations had a root cause written and coded **before any method or evidence** (0 evidence items in every case; "No supporting evidence linked" on every typed root cause), and "Repeated melt gear pump trips" reached Monitoring that way. Meanwhile 19 open trigger recommendations sit on a tab of their own — two of them for "Pelletizer knife wear", for which an investigation is already open, and nothing on the row says so. The proposal keeps every server rule and capability and reshapes the module on the P01/P02 pattern: a **register** with server KPI cards and tabs top right; **Start investigation as a step form**; a workspace titled "RCA analysis › <investigation>" with one label row, **workflow moves in the header**, a server-driven **Next step** card instead of the guide, and **five tabs in RCA order** (Overview · Evidence · Analysis · Actions · History), actions and evidence as tables with their own record pages.

---

## 1. Inventory

### 1.1 Routes and gates

| Route | Component | Gate | Today on HDPE-TRAIN |
|---|---|---|---|
| `/rca` | `pages/rca-list-page.tsx` → `rca-list-tabs.tsx` (`?tab=` cases / `actions` / `recommended`) | menu gate `canViewOperations` (any role); without `canViewAnalysis` (operator) → `actions/owner-actions-screen.tsx` "My RCA actions" | 4 investigations (Draft, Analysis, Monitoring, Closed); 3 actions (2 overdue); 19 open recommendations |
| `/rca/new` | `pages/new-case-page.tsx` (standalone `new-case-form.tsx`; event mode `event-case-section.tsx`) | `canWriteRca` (`reliability_engineer`, `manager_approver`, SuperAdmin) else "No access · Only reliability engineers and manager approvers open investigations." | standalone, event and existing modes render; no template ("No active template in this plant.") |
| `/rca/:caseId/*` | `case/case-workspace-page.tsx` | menu gate; edits `useCanWriteRca` (false when Closed); owners via `useActionAccess`; approver from `readiness.approver.canApprove` | |
| sub routes | `''` overview · `/definition` · `/evidence`, `/evidence/new`, `/evidence/:id`, `/evidence/:id/edit` · `/analysis`, `/analysis/:tool` (9 tools) · `/actions`, `/actions/recommendations/new`, `/…/:id/edit` · `/links` · `/history` · `*` → overview | | anchors `#rca-workflow`, `#causes`, `#rca-actions`, `#action-<id>`, `#outcome`, `?recommendation=` |
| `/rca?case=` `?rca=` `?eventId=` | legacy redirects (`model/case-filters.ts`) | | |

Sidebar section "Asset reliability": RCA analysis · Bad actors · Recurring causes · Cause portfolio · Knowledge base · Work-order operations · Tasks (`features/auth/navigation-items.ts`).

### 1.2 List `/rca`

| Region | What it shows / does | File | Verdict |
|---|---|---|---|
| Header | eyebrow "ASSET RELIABILITY", h1 "RCA analysis" | `rca-list-page.tsx` | **merge** → title "RCA analysis" (no eyebrow), D1 |
| Tabs | Investigations · Actions · Recommended, a row under the title | `rca-list-tabs.tsx` | **move** → top right in the header (`AreaTabs inHeader`) |
| Band end | "New investigation" (writers) or "Read-only" hint | `list-band-end.tsx` | **move** → primary button at the header's far end; readers: nothing (hint only on hover of the disabled button is not needed — no button) |
| Filter band (Investigations) | search "Search titles"; Status, Priority, Target date (Any / Overdue / Not overdue), Open or closed; Cause chip when `causeCodeId`; phone sheet "Filters" | `case-filters-bar.tsx`, `cause-code-filter-chip.tsx` | **move** → card head filters (search, Status, Priority, Target date, Open/closed); Cause chip stays |
| Count chips | "All: 4 · Analysis: 1 · Closed: 1 · Draft: 1 · Monitoring: 1 · Overdue: 0 · Open critical: 0", toggle buttons | `case-summary.tsx` (`GET /v2/rcas/summary`) | **replace** → 6 KPI cards from the same request (D2); status chips go (they repeat the Status filter) |
| Card "Investigations" + "?" | `casesHelp` ≈ 350 words (What it shows, counts, 6 columns, 5 filters, who does what) | `model/list-help.ts` | **drop** the "?" (no formula); role rule → disabled reason |
| Table | Investigation · Status (+ Re-evaluate badge) · Priority · Lead · Unit · Trigger ("Stop 1 Nov 08:40" link) · Actions ("0/2 done" link + "2 overdue") · Target close · Opened; row → `/rca/:id` with the list query | `case-columns.tsx` | **keep**, one value per cell: Actions splits into "Actions done" and "Overdue actions"; Trigger stays a link; row click unchanged |
| Empty states | "No investigations yet." / "No investigation matches these filters." + Clear filters | `case-table.tsx` | keep |
| Actions tab band | Unit, Status, Mine (default on), Overdue, Effectiveness pending | `action-queue-tab.tsx` | **move** → card head; Unit follows the header unit |
| Actions tab table | Action · Investigation (link) · Owner · Due (+ Overdue) · Status; row → `/rca/:id/actions#action-…` | `action-queue-table.tsx` | keep; row → the action's own page (D9) |
| Actions tab "?" | ≈ 90 words | | drop |
| Recommended tab band | Unit | `recommended-tab.tsx` | move → card head + **Trigger** filter (existing server param `trigger`), D15 |
| Recommended table | Event ("Event on HDPE Extruder 1" link) · Reason · Asset · Start · Why recommended (2 lines: "Large lost quantity · RCA policy v2" / "lost 15.03 t (limit 6.72 t)") · Recommended on · Decide (Create investigation / Link to existing / Dismiss) | `recommendation-queue.tsx` | keep; one value per cell (Trigger · Figure · Policy); whole row opens the event; buttons `sm` |
| Dismiss dialog | "Dismiss this recommendation?", Reason* | `components/dismiss-recommendation.tsx` | keep (P01 dialog head) |
| Operator screen | "My RCA actions" (title twice: h1 and card), Status filter, table | `owner-actions-screen.tsx` | keep; title once |

### 1.3 Start investigation `/rca/new`

| Mode | Today | Fields | Verdict |
|---|---|---|---|
| Standalone | eyebrow + "New investigation"; one card "Investigation" + "?" (≈ 700 words over the page's three "?"); parts Problem · Scope · Starting point (optional); Create investigation / Cancel; disabled reason under the button | Title*, Problem statement, Unit (Whole plant), **Priority (default Medium)**, Target close date, Consequence class (Not classified) + hint line, Template (disabled "No active template in this plant.") | **move** → step form (D10) |
| Event (`?eventId=`) | "Investigate an event"; band "Production loss · 7 Nov 06:00–18:00 / HDPE Extruder 1 · No asset recorded · 12 h"; card "Investigation" with radios New / Existing; right column Evidence package (Event revisions 3 · Cause "MECH-KNIFE Pelletizer knife wear" · Trend window · Recurrence (90 d) "same asset — · same reason 2" · Approved impact 12.1 t + 2.9 t, 2,255 USD) and Similar past investigations ("Reactor R1 temperature excursion on 8 Nov · similar words · Not verified · Record quality 70 / 100") | same minus Unit; title and statement prefilled; "Link note (optional)" | step form; evidence package and similar cases in step 1 |
| Existing (`&mode=existing`) | "Find the investigation": Same asset (on when the event has an asset) · Same reason (off) · Within ±7 days (off) · search · listbox; "No investigation matches." on the 9 Nov screen-changer stop | | **fix** defaults: Same reason on when the event is coded (D4) |
| Loss line (`&lossLineId=`) | button "Create investigation and link the loss line"; on link refusal stays with `LossLineFollowUpError` | | outcome screen carries the refusal |

### 1.4 Workspace frame (every tab)

| # | Element | Content (live, "Repeated melt gear pump trips") | File | Verdict |
|---|---|---|---|---|
| F1 | Header | eyebrow "ASSET RELIABILITY", h1 "Investigation" (the case is not named) | `case-header.tsx` | **merge** → "RCA analysis › Repeated melt gear pump trips" |
| F2 | Band | case search-select (32 rem), "Export PDF", "Export ▾" (JSON, 3 CSV, Copy link), "RCA analysis ↗" | `case-band.tsx`, `case-select.tsx`, `case-export-*.tsx` | select → compact dropdown top right; exports → More menu; "RCA analysis ↗" → parent link |
| F3 | Strip (sticky) | "Monitoring" · "High priority" · "HDPE Extruder 1" · "Triggered by Stop · 1 Nov 08:40 ↗ +6 more events" · "No approved loss yet" · "Opened 8 Dec · target 15 Dec" · lock chip | `case-strip.tsx`, `case-trace.tsx`, `closed-case-notice.tsx` | **move** → label row (same facts, plus Consequence class and Lead which today live only in cards) |
| F4 | Lock chip | writer on closed: "Closed: read only" + "Go to workflow"; reader: "Read only" + one-line reason | `closed-case-notice.tsx` | keep as a label with the reason on hover |
| F5 | Notes | pending definition draft warning; re-evaluate notice (closed, recurrence) with paragraph | `case-notes.tsx`, `overview/reevaluate-notice.tsx` | draft: one warning row (it blocks); re-evaluate: "!" on the status label + Reopen in the header |
| F6 | Tabs | Overview · Evidence · Analysis · Recommendations & actions · Links & outcome · History | `case-nav.tsx`, `model/case-sections.ts` | **5 tabs, top right** (D8) |

### 1.5 Workspace tabs

**Overview** (`overview/`), main column + side column ≥ 1280 px:

| Card | Content | Verdict |
|---|---|---|
| Progress + "Guide" badge + "?" (≈ 120 words) | stage stepper Draft → … → Closed; 5 tiles computed in the browser: Definition ("Statement only; no charter, no team"), Data collection ("0 evidence items"), Analysis ("Root cause written down" / "No method and no root cause yet"), Actions ("2 actions, 0 done"), Closure ("Not requested" / "Approved 8 Dec") | **replace** by the server **Next step** card (D7): stage line kept, tiles go |
| Definition + "?" (≈ 130 words) | Consequence class, Problem statement, Root cause, Team charter ("Not recorded"); Edit definition; Delete (open, no links) | **keep** as "Problem" facts card; Team rows join it; Delete → More menu |
| Workflow + "?" (≈ 230 words), id `rca-workflow` | Effectiveness ("Not verified yet"); "Needed to accept the investigation" / "Needed for closure" (server blockers with fix links "Open 5-Why …"); "Advice (does not block)"; **Residual risk** textarea + hint "e.g. spare seal kept on site…"; **Reason** textarea + hint "Required for these moves: say why, in a sentence."; move buttons (disabled reasons beside them); Last workflow note; Closure requested / approved by; "Root cause rule · Coded root causes: 1"; "Same-problem events · 4 linked … since it opened" | **split**: moves → header (D6); blockers and advice → Next step; facts → "Closure & effectiveness" card; textareas → move dialogs |
| Team + "?" | Team lead, Team members ("No team members yet.") | **merge** into Problem |

**Definition sub page** (`/definition`): "‹ Back to overview"; draft notices (restore / discard / timezone / 20-draft limit); card "Investigation definition" (Title, Consequence class + hint, Priority, Target close date, Unit; Problem statement; Team charter + hint; Root cause + hint "A person's finding; automation never sets it. The 5-Why tool can fill it in."); card Team (lead, members); Save bar. **Keep** as sub page "… › Edit problem" (D16), hints trimmed, behaviour and draft logic unchanged.

**Evidence** (`evidence/`):

| Element | Today | Verdict |
|---|---|---|
| Card head | "Evidence" + "?" (≈ 150 words) + Add evidence | keep; "?" dropped |
| Type count badges | "Photo 0 · Document 0 · Video 0 · Note 0 · Time series 0" on an empty list | **drop** (Type filter in the head instead; counts are not a decision) |
| Table | Evidence · Type · 5P · Request · Requested from · Request due (+ Overdue) · Request status · Verified · Files; row → item page | keep, one value per cell |
| Item page | "‹ All evidence"; card with Type, Description, Source, Observed at, Asset, 5P, Severity, Category, Location, Tags, Supports; Files; Time series; Evidence request; Record (Verified by, Collected) | keep as "… › <item>" bento |
| Add / edit evidence | one long page, ≈ 25 fields in 5 parts; defaults **Type Note, 5P Parts, Severity Medium, Request status Pending** | **step form** (D10) with empty defaults (D11) |

**Analysis** (`analysis/`):

| Element | Today | Verdict |
|---|---|---|
| Analysis methods + "?" (≈ 90 words) | flat link "Definition"; 9 tiles name · description · state ("Saved", "Not started", "3 nodes") | keep tiles (no descriptions on the tile; on hover); **"Required" badge** on the method group the server's `rules.investigationDepth.methodGroups` names |
| Tool pages (9) | "‹ All methods"; one card; save state; toolbar; dialogs (node, event, connection, add cause); conflict alert; save bar with disabled hint; 5-Why "Root cause" + "Also set it as the investigation's root cause" + sentence "Investigation root cause now: "…". Checking the box replaces it." ; checklist "Guide" | keep; title "… › 5-Why", Save in the header; the sentence becomes the checkbox's hover |
| Causes + "?" | Locked badge; Add cause; groups Root / Direct / Contributing; statement · "Control loop tuning not updated after a process change · ME-CONTROL-TUNING" · "No supporting evidence linked" · Edit / Delete; inline editor | **table** Kind · Cause · Cause code (name only) · Evidence · Logic-tree nodes; Add / Edit in a dialog; "Not supported by evidence" label (I1) |

**Recommendations & actions** (`case/actions/`, `actions/`):

| Element | Today | Verdict |
|---|---|---|
| Recommendations card + "?" (≈ 200 words) | head: Create investigation task · Add recommendation · "Tasks ↗"; search, Status, Priority; table Recommendation · Status · Priority · Owner · Due · Est. cost (money) · Actions · Task; empty "No recommendation yet." + second Add button | keep table; Create investigation task + Tasks → More menu; one Add button; recommendation form → dialog (7 fields) |
| Actions card + "?" (≈ 450 words, the longest) | one bordered block per action: title · status select · verification badge ("No verification planned") · Edit; facts Type · Owner · Due + Overdue · Verifier ("Not named") · Verification method ("Not stated"); Create task; disclosure **Evidence & effectiveness** (Completion form + Mark done, Baseline sentence + criteria sentence, Verdict + coverage + reasons, Realized); inline Edit fieldset; "Add action" disclosure with 13 fields | **table** + action record page (D9); Add action → step form |
| Cancel action | dialog, Reason* | keep |

**Links & outcome** (`case/links/`, `links/`, `outcome-panel.tsx`):

| Element | Today | Verdict |
|---|---|---|
| Links + "?" (≈ 170 words) | Link · Linked · Source ("by a person" / "by an RCA trigger") · Reason · Evidence package (Show package → Event revisions, Cause "MECH-VIBRATION High vibration trip", Trend window, Recurrence, Approved impact); **Reason "policy:59c0be61-5b48-4a4c-87dc-5e17d5376460@2:duration:b6be8675-…"** on trigger links | **move** to Evidence tab as "Linked records"; reason in words (D13); package in a row dialog |
| Add a link card | always open: Link type; filters Unit / Reason / From / To / Search; picker table of production events with "Link" per row ("Production loss declared by the plant (gateway)"); Advanced: link by reference | **dialog** "Link a record…" (type → find → note) |
| Outcome + "?" | Approved historical loss · Claimed avoided loss · Realized difference (three columns) | **move** to Overview (did it work); D14 |

**History**: table When · By · Change; values as stored: "Due date: none → 2026-12-05", "Root cause (characters): none → 89 characters", "Cause code: … · ME-CONTROL-TUNING", "Changed: Evidence (which item changed was not recorded) · Link type · Linked by · Reason · Source", "Reason: Investigation B: Monitoring" (seed note). **Keep**; plant dates, words not character counts, names without codes (D13).

### 1.6 Dialogs and forms (all)

Full pages: Definition editor (8 fields + team), Evidence form (≈ 25), Recommendation form (7). Inline: Add action (13), Edit action (8), Completion (4 + files), Baseline correction (propose 2, decide 1), Cause editor (5), Add a link (card). Dialogs: logic-tree node, event diagram event / connection, fishbone cause, cancel action, workflow confirms (Accept / Request closure / Approve the closure), destructive confirms (investigation, evidence, recommendation, node, event, cause, reset tree, remove why, remove fault-tree node), dismiss recommendation, event "Investigation" dialog, evidence-link popover.

### 1.7 Who uses what (live, per role)

| Persona (role) | `/rca` | Workspace | Moves seen live | Notes |
|---|---|---|---|---|
| admin (SuperAdmin) | 3 tabs, New investigation | all edits | Start the investigation (Draft); Back to investigation + Accept… (Analysis, disabled: blockers); Back to analysis + Request closure (Monitoring, disabled); Reopen (Closed, disabled until a reason) | sees **Mark done** on actions he does not own |
| farid (reliability_engineer, lead) | same | all edits | same as admin on open cases; on Closed: **no** Reopen (not independent) | owner of both overdue actions: Save evidence, **no Mark done** (verifier ≠ owner) |
| reza (manager_approver) | same | all edits | as farid + **Reopen** on Closed | |
| maryam (manager_approver, closure reviewer) | same | all edits, Mark done | as reza (she approved Reactor R1's closure and is still offered Reopen) | Approve / Reject closure not seen: no case in Closure review |
| leila (production_engineer) | 3 tabs, "Read only" | read only + own actions | none | owns the done action on Reactor R1 (closed); her Actions tab shows it |
| omid (operator) | "My RCA actions" only ("No open RCA actions.") | readable by URL, all tabs, "Read only" + reason | none | no money; /rca/new "No access" |
| sara, shirin, neda | 3 tabs, "Read only" | read only; see blockers with "Open 5-Why …" links | none | sara: approved loss (none on HDPE-TRAIN cases) |

---

## 2. UI flow (how users arrive and move)

```
Sidebar "RCA analysis" ─► /rca (Investigations) ─row─► /rca/:id (Overview)
                         ├► ?tab=actions ─row─► /rca/:id/actions#action-…  (long page, scroll to the block)
                         └► ?tab=recommended ─Create─► /rca/new?eventId=   ─Link─► …&mode=existing  ─Dismiss─► dialog
Event page "Investigation" ─► dialog: linked case ↗ · recommendation + Dismiss · similar past (→ knowledge base) · "Create or link investigation" ─► /rca/new?eventId=
Period loss line "Start investigation" ─► /rca/new?eventId=&lossLineId=
Downtime Pareto / bad actors, Reliability › Bad actors "Start investigation" ─► /rca/new?unitId=&title=&description=
Recurring causes / Cause portfolio counts ─► /rca?causeCodeId=…[&status=]
Dashboard / Ops reports KPIs ─► /rca?open=true · ?due=overdue · ?tab=actions&mine=false&overdue=true …
My work › RCA actions, notifications, tasks ─► /rca/:id/actions#action-…
Approvals › RCA closures ─► inline decision (workflow card content) or /rca/:id
/rca/new ─create─► /rca/:id (replace) ;  /rca/:id ─"RCA analysis ↗"─► /rca?<saved filters>
Workspace: 6 tabs; Evidence ─► /evidence/new (page) ; Analysis ─► /analysis/:tool (page) ; Actions ─► /recommendations/new (page)
```

Where it is hard, repetitive, hidden or out of order:

1. **The "what next" guide is wrong.** Progress tiles are computed in the browser (`model/case-progress.ts`) and disagree with the server gate (K6): Analysis case ticks "Analysis done" while the server's first blocker is the missing method; the closed case shows Definition and Data collection "open". The server's real blockers are in another card, in the side column.
2. **The moves are hard to reach and hard to use.** The only workflow controls are at the bottom of a side card under two always-visible text boxes; which box a move needs is told by a disabled reason ("Write a reason to go back.", "Clear the blockers above first."). On a 1440 px screen the left column ends after Definition and leaves ~700 px empty (screenshot `s-overview`).
3. **Conclusion before evidence is the path of least resistance.** Root cause is a field of the very first form after the title (Definition), the 5-Why can overwrite it, and the coded cause can be added on Analysis without evidence. Live: all four cases have a written root cause and 0 evidence items; "Repeated melt gear pump trips" (Minor) was accepted into Monitoring that way. Nothing on screen marks such a root cause as unsupported except a muted "No supporting evidence linked" line on Analysis.
4. **The chain is split by tab, not by question.** Linked events (the first evidence of what happened) are on "Links & outcome", far from Evidence; the Outcome ("did it work") is on the same tab as links; recommendations and actions share a tab, but effectiveness is hidden in a closed disclosure per action.
5. **Actions are long blocks with nested disclosures.** Each action = header, 5 facts, Create task, a closed "Evidence & effectiveness" disclosure with four parts, an inline edit fieldset; Add action is a 13-field disclosure under the list. My work, notifications and the Actions tab all land on an anchor inside this page.
6. **Recommendations do not see open investigations.** Two "Pelletizer knife wear" recommendations (2 Nov, 7 Nov) sit next to an open "Pelletizer knife wear" investigation (Analysis) with nothing linking them; the event dialog's "Similar past investigations" offers "Reactor R1 temperature excursion" (similar words, closed) instead. Existing-mode search starts with "Same asset" ticked and "Same reason" off.
7. **Recommendation noise.** 13 of the 19 open recommendations are "Large lost quantity · RCA policy v2" on HDPE Extruder 1 declared shift losses ("No asset", limit 6.72 t), one per shift; the tab has only a Unit filter although the server accepts `trigger`.
8. **The same fact in many places** (§4) and **old patterns** (§7): "Investigation" as title, ↗ exits, outline buttons with icons, 20 documentation "?", hint lines under fields, typed defaults shown as values.
9. **Backend words on screen**: raw trigger keys in Links, "MECH-VIBRATION", "ME-CONTROL-TUNING", ISO dates and "89 characters" in History, "(gateway)" in the link picker.
10. **Sub pages lose their place**: "‹ All methods", "‹ All evidence", "‹ Back to overview" under the full frame; the page title stays "Investigation" on a 5-Why, an evidence item or a form.

---

## 3. Logical / RCA flow and where the UI fights it

```
Trigger fires ─► recommendation (open, provisional while the event is open) ─Dismiss (reason)─► dismissed
      │                                    └ repeat on same asset+mode ─► linked to the open case
      └─ person: Create / Link ─► Draft ──Start──► In progress ──Move to analysis──► Analysis ──Accept (gate)──► Monitoring
                                     ▲ Back to draft (reason)   ▲ Back to investigation (reason)          │ Back to analysis (reason)
                                                                                                          ▼
              Closed ◄──Approve the closure (independent manager)── Closure review ◄──Request closure (gate + residual risk)
                │  Reject the closure (reason) ─► Monitoring
                └─ Reopen (independent manager, reason) ─► Analysis ;  recurrence watch 180 d ─► "Recurred after closure" recommendation
Closure ─► linked events "Investigation completed" ─► unpublished knowledge entry ─► Knowledge base
Inside: evidence (+ requests) · methods (9) · typed causes (root / direct / contributing, coded) · recommendations ─► actions (owner, due, verifier ≠ owner, window) ─► done with evidence ─► effectiveness verdict (Effective / Not effective / Not enough evidence yet)
```

| Step | What the user must know to act | Where it is today | Problem |
|---|---|---|---|
| Triage a trigger | what fired, figure, policy version, is there an open case on this problem | Recommended tab (no open-case hint), event dialog | open case of the same reason not shown; 13 rows of one trigger kind, no Trigger filter |
| Start | event, its evidence package, similar cases, class and depth it implies | `/rca/new` one long card; class hint under the field | long form; priority defaults Medium (absence as a value); the depth the class requires is shown only later as blockers |
| Scope & team | class, charter, team (from Significant up) | Definition sub page, Team card | Team is a separate card on Overview and a second card on the editor |
| Evidence | what is collected, requested from whom, due, verified | Evidence tab; linked events on Links tab | evidence of what happened split over two tabs; form ≈ 25 fields with values preset |
| Analyse | which methods the class requires; method states | blockers in the Workflow card ("needs a 5-Why, Fishbone, Logic tree or Fault tree with content") | the method tiles do not say which are required |
| Causes | root / direct / contributing, coded, supported by evidence | Causes card under the tiles; case root-cause text on Definition; 5-Why root cause | root cause in five places (K5); unsupported causes look like conclusions |
| Accept (→ Monitoring) | server blockers of `investigation` | Workflow card, side column | disabled button at the bottom of a long card; no list of what is still missing next to the button |
| Actions | owner, due, verifier ≠ owner, verification window, evidence | Actions blocks | facts in blocks, effectiveness hidden in a disclosure |
| Verify | baseline, criteria (policy version), verdict, coverage | disclosure per action | "Not enough evidence yet" sits with a "Realized: 0.16 fewer recurrences than expected" line (D14) |
| Request closure | closure blockers, residual risk | Workflow card textarea | residual risk typed in an always-open box before the move |
| Approve / reject / reopen | blockers, frozen verdict, residual risk, who requested, independence | Workflow card; approvals inline decision | approver sees the same long card; no Closure review case on HDPE-TRAIN to check live |
| Learn | knowledge entry, recurrence | Knowledge base; re-evaluate notice on Overview | fine; notice is a paragraph |

---

## 4. Repeated facts

| Fact | Where it repeats |
|---|---|
| Status | strip badge · stage stepper (current) · Progress "Closure" tile · Workflow "Waiting for an independent manager approver" · lock chip "Closed: read only" |
| Root cause | Definition "Root cause" · Definition editor · 5-Why root cause + "Investigation root cause now: …" · Causes (typed root causes) · Progress tile "Root cause written down" · Workflow "Root cause rule · Coded root causes: 1" · logic-tree "Confirmed root cause" (K5) |
| Approved loss | strip "No approved loss yet" · Outcome "Approved historical loss · No approved loss yet (no approved period carries a line of this cause)" · each evidence package "Approved impact" |
| Dates | strip "Opened · target · closed" · Definition target close · Progress "Approved 8 Dec" · Workflow "Closure approved by Maryam, 8 Dec 15:06" |
| Team | Overview Team card · editor Team card · Progress "no team" |
| Trigger / linked events | strip "Triggered by … +6 more events" · Links table · Workflow "Same-problem events · 4 linked …" · Timeline tool |
| Counts | Progress "0 evidence items" + Evidence type badges; Progress "2 actions, 0 done" + list "0/2 done"; method states on tiles and in Progress |
| Effectiveness | Workflow "Effectiveness" · per-action Verdict · Outcome "Realized difference" |
| Investigation status counts | count chips · Status filter options (same filter twice) |
| Title | case select · browser tab · Definition field · tool defaults |

## 5. Text to cut (no explanatory text)

- Workflow hints "How the risk that remains is accepted or handled, e.g. spare seal kept on site, monthly vibration check." and "Required for these moves: say why, in a sentence." → field labels in the move dialogs; placeholder only.
- "Advice (does not block)" heading → "Advice" rows with an info glyph.
- Lock chip reason paragraph "Reliability engineers and manager approvers change investigations; action owners update their own actions on Recommendations & actions." → hover on the "Read only" label.
- Re-evaluate notice paragraph "The investigation is not reopened automatically. Reopen it in the workflow …" → "!" on the status label ("Recurred after closure since 12 Dec") + Reopen… / Dismiss in the header.
- Consequence-class hint "Actual or potential consequence; sets the methods and team the investigation needs." → on hover of the label.
- Charter hint "Mission, scope and goals …, e.g. why pump P-101 keeps tripping …" and root-cause hint "A person's finding; automation never sets it. …" → placeholder / none.
- 5-Why "Investigation root cause now: "…". Checking the box replaces it." → hover of the checkbox.
- Baseline criteria sentence "Effective when the same-mode rate falls by at least 50 % over at least 600 run hours. Thresholds frozen from RCA policy v2 …" → Criteria row "≥ 50 % fewer · ≥ 600 run h · policy v2"; the rule in the "?" of Effectiveness.
- "The verification window is fixed once the action is done; reopen the action to change it." → disabled reason on the date fields.
- Links "This investigation is closed: reopen it to add a link." → disabled "Link a record…" with the reason on hover.
- Evidence "Who verified it and when are recorded on save." · "Photos, documents, spreadsheets or videos (up to 25 MB each)." → hover / the upload control's own label.
- Recommendation cost hint "No currency is recorded with it." → the field reads "Estimated cost (USD)" (money is USD only, owner decision 9).
- Method tile descriptions ("Causes by category, with their evidence; a person confirms each one.") → tile hover.
- Empty-state duplicates: "No recommendation yet." + second "Add recommendation" button → one button in the head.

## 6. "?" content to trim (formula or hard rule only)

20 "?" today (list 3, new 3, Overview 4, Definition editor 1, Evidence 2, Analysis 2 + 9 tool helps, Actions 2, Links 2, History 1). Each opens "About …" documentation (What it shows, terms, who does what). Proposed: **3**.

| Card | Keep (formula / hard rule) | Drop |
|---|---|---|
| Next step | the gate rules from the server's `rules`: methods required for the class, team charter from Significant, coded root cause rule, "operator error / human error" refused, 5-Why guideline levels 5 | stage descriptions, glossary |
| Effectiveness (action page) | Effective when same-mode rate falls ≥ x % over ≥ y run hours (zero repeats for major); coverage ≥ 95 %; rate per 1,000 run hours | sections on baseline origin and correction |
| Outcome | the three figures are never added: approved historical loss (plan ledger, approved revisions, contribution margin) · claimed avoided loss (owners) · realized difference (verification vs baseline) | the rest |
| every other card, the 9 tool helps, list, form helps | — | remove (role rules become disabled reasons on hover; meanings become hover captions) |

## 7. CPA rules not yet met (checklist)

| Rule (P01 / 13–14 Dec) | Today | Proposal |
|---|---|---|
| Top-level work page: title, tabs top right, actions top right | eyebrow + h1, tab row under it, New investigation in a band | "RCA analysis", tabs top right, New investigation primary |
| Sub page "Section › Record" with parent link | eyebrow + "Investigation"; "‹ All methods" back links | "RCA analysis › Repeated melt gear pump trips"; "Repeated melt gear pump trips › 5-Why" |
| Card heads [title][badges][filters] … [?][!][buttons] | filters in a PageBand above the card; count chips in the head | filters in the head, "?"/"!" at the right end |
| KPI cards label + icon + value, hover, clickable | toggle chips "Draft: 1" | 6 server KPI cards (D2) |
| One value per cell; whole row opens | Actions "0/2 done · 2 overdue"; Why recommended in two lines; recommendations rows not clickable | split columns; rows open |
| Facts as label/value bento | Definition and Team as separate cards; action facts in blocks | Problem card; action record page |
| Step forms with success/failure screens | none (Start, Evidence, Action are long single forms) | Start investigation, Add evidence, Add action |
| One "!" per card; no full-width notes except blocking ones | re-evaluate paragraph, draft notices, Read-only paragraph | "!" glyphs; one blocking row for an unsaved draft |
| "?" only for formulas or hard rules | 20 documentation popovers | 3 |
| No explanatory paragraphs / hints | §5 | cut |
| Disabled buttons give their reason on hover | reasons printed beside buttons ("Clear the blockers above first.") | hover |
| Secondary buttons grey, no arrows | outline buttons with icons; "RCA analysis ↗", "Tasks ↗" | grey, no glyphs |
| Control sizes by place | header 32 / card head 28 / row 24 | as kit |
| No empty space | Overview left column half empty; Outcome a 3-column card on its own tab | bento |
| Codes and backend words off user text | MECH-…, ME-…, policy keys, "(gateway)", ISO dates | names only (D13) |
| Absence is not a value | Priority Medium, 5P Parts, Severity Medium, Request status Pending, Type Note preset | empty / "Not set" (D11) |

---

## 8. RCA practice check (rca-sme §4 invariants against the live screens)

| Invariant | Today | Verdict | Proposal |
|---|---|---|---|
| I1 hypothesis never shown as a verified root cause | logic-tree unverified = neutral "Cause (not verified)" (fixed); typed root causes without evidence look like conclusions (only a muted line) | fix | "Not supported by evidence" neutral label on the cause row and in Next step advice; D12 for the gate |
| I2 verified words / success tone only for recorded outcomes | Progress tile "Analysis (done)" ✓ with no method; closed case tiles mix ✓ and open | fix | guide tiles go (D7) |
| I3 AI labelled, no violet | no AI in RCA (code and live); "similar words" matching is rule-based | pass | no AI proposed; if wanted later it is an addition |
| I4 automation recommends | Recommended rows have what fired + policy version + provisional; dismiss with reason | pass | keep; Trigger filter (D15) |
| I5 case shows what justified it | strip: trigger + approved loss | pass | label row, both linked; approved loss label opens Overview › Outcome |
| I6 three outcome figures separate | separate columns | pass / ask | D14 on realized shown with "Not enough evidence yet" |
| I7 actions show owner, due, status, verification together | yes, in blocks | pass | one table row: Owner · Due · Status · Verification · Verdict |
| I8 overdue warning, not alarm | warning (fixed) | pass | keep |
| I9 closed case shows its result | Workflow card: approved by, requested by, verdict (frozen), residual risk, note | pass | "Closure & effectiveness" card first on Overview of a closed case |
| I10 gates from the server; guide labelled | server blockers shown; browser guide labelled "Guide" but placed first and contradicting | fix | Next step = server readiness only (D7) |
| I11 evidence traceable | package frozen at link time; item page keeps source / observed / collected / verified by | pass | package in a row dialog |
| I12 no blame wording | server refuses "operator error"; placeholders neutral | pass | — |
| I13 independence visible | approved by / requested by; self-decided badge on SuperAdmin | pass | keep in Closure & effectiveness; a disabled Approve / Reopen gives the server's independence reason on hover |
| I14 locks say why | Locked badge on causes with hover; team lock | pass | keep |
| I15 no money without `canViewMoney` | omid: no USD, no Export PDF | pass | keep |
| I16 absence is not a value | Priority Medium preset, evidence form Parts / Medium / Pending / Note preset | fix (ask) | D11 |
| I17 plant time | list and strip plant days; History "2026-12-05" | fix | D13 |
| I18 each fact once | §4; root cause in five places | fix | root cause: case text (Overview › Problem) + typed causes (Analysis); tools keep their own; Progress tile and Workflow "Root cause rule" line go into Next step only when blocking |
| I19 every count drills | chips filter; list "0/2 done" link | pass | KPI cards drill |
| I20 nothing computed in the browser | Progress tiles are computed in the browser | fix | D7 |

### SME & functional check — RCA analysis (`/rca`, `/rca/new`, `/rca/:caseId/*`)
Question the page answers: List — "Which investigations, actions and trigger recommendations need me now?" Start — "Does this event need an investigation, a new one or an existing one, and how deep?" Workspace — "Why this case, what do we know, what will we do, did it work — and what is the next move?"
Readers and decisions: farid (reliability_engineer, facilitator) → triage, open, analyse, plan, accept, verify, request closure; reza / maryam (manager_approver) → approve / reject closure, reopen, decide baseline corrections, also write; leila (production_engineer), omid (operator) → own actions (status, completion evidence); sara (production_accountant) → approved loss; shirin, neda → read; admin (SuperAdmin) → all, self-decided marked. No maintenance-planner role (closest: farid, work orders).
Basis: `GET /v2/rcas` (keyset, 20, newest first; filters q, status, priority, overdue, open, causeCodeId, unitId), `GET /v2/rcas/summary` (plant-wide today), `GET /v2/rca-actions` (keyset 20, due first), `GET /v2/rca-recommendations?state=open` (keyset 20), `GET /v2/rcas/:id` + `/readiness`, `/links`, `/outcome`, `/analyses`, `/actions`, `/causes`, `/history`; money with `canViewMoney`; plant days and plant time.

| # | Check | What the screen does (today → proposal) | Verdict | Change |
|---|---|---|---|---|
| U1 | Readers named with their decision | implicit → named above and in the role matrix | pass | — |
| U2 | First screenful answers the reader's question | list: filter band + chips before rows; workspace: frame + browser guide, real blockers in the side column | fix | KPI row + table; Overview opens with Next step (server) and the move in the header |
| U3 | Work actions where the decision is made, by server role set | moves at the bottom of the Workflow card; Mark done in a disclosure | fix | moves in the header; Mark done on the action page; role sets unchanged |
| O1 | Why → know → do → did it work → history | tabs: Overview · Evidence · Analysis · Recs & actions · Links & outcome · History | fix | Overview (why + next + did it work) · Evidence (incl. linked records) · Analysis · Actions · History (D8) |
| O2 | Header states the case once; body does not repeat | strip + Progress + Workflow + Definition + Team repeat status, root cause, dates, team | fix | label row once; §4 |
| O3 | Blockers near the move they block | blockers in the side card, button under textareas | fix | Next step card + disabled reason on the header move |
| M1 | GLOSSARY words | "Investigation", "Recommendation", "Action", "Evidence request" | pass | "Recommendations & actions" tab → "Actions" (the card titles keep both words) |
| M2 | Hypothesis / verified / root / direct / contributing distinct | typed causes without evidence look final | fix | "Not supported by evidence" label; D12 |
| M3 | No absent value shown as a value | Priority Medium and evidence presets | ask | D11 |
| M4 | Tones | status tone + glyph + word; overdue warning; priority neutral | pass | — |
| M5 | Verdicts and reasons as sent; coverage and policy version | yes, in the disclosure | pass | on the action page |
| M6 | Approved loss names unit, currency, basis | Outcome basis sentence (help) | pass | basis on hover of the figure |
| M7 | No blame wording | pass | pass | — |
| M8 | No violet | none | pass | — |
| C1 | Every field, column, filter, tab, state, link in "what stays" | §9 map | pass | — |
| C2 | Warnings visible: provisional trigger, re-evaluate, locked, closed, self-decided, money hidden, coverage below minimum, mapping missing ("needs a state mapping for this unit") | each a label, "!" or row | pass | none moved into a "?" |
| C3 | Evidence traceability | kept | pass | — |
| C4 | Actions keep owner, due, status, verifier, evidence, window, verdict together | blocks | pass | table row + action page |
| D1 | Case ↔ trigger event ↔ linked events both ways | strip link, Links table, event dialog | pass | — |
| D2 | Case ↔ approved loss lines ↔ period accounting; figure without target says why | approved loss has no drill (K4) | ask (existing) | Outcome "Approved historical loss" opens the loss lines when the server sends their ids (not today) — listed in Risks, not a new decision |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks; queue ↔ case | anchors in a long page | fix | action record page; row links |
| D4 | Counts drill to filtered lists | chips filter in place | pass | KPI cards drill |
| D5 | Drills keep scope | list query in navigation state | pass | parent link keeps it |
| S1 | Each state reads correctly | Draft, Analysis, Monitoring, Closed seen; In progress and Closure review not on HDPE-TRAIN | pass (partly unchecked) | — |
| S2 | Overdue warning | yes | pass | — |
| S3 | Say what is missing | "Nothing collected yet.", "No actions yet.", "No approved loss yet (…)" | pass | shorter words, same meaning |
| S4 | Verification states | "No verification planned", window, verdict | pass / ask | D14 |
| S5 | AI unavailable | not applicable | pass | — |
| S6 | Loading / empty / error distinct | DataState with Retry | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid, maryam | done (+ shirin, neda) | pass | — |
| R2 | Writers vs readers | readers see no edit controls, "Read only" with reason | pass | reason on hover |
| R3 | Owners update only their own action, never mark done | farid (owner) has Save evidence, no Mark done | pass | not checked live for a non-writer owner with an open action (none) |
| R4 | Approve / reject / reopen only for an independent approver | farid not offered Reopen on his closed case; reza / maryam are | pass | non-independent users see the moves disabled with the server's reason on hover (today they are hidden) |
| R5 | omid: no money, My RCA actions only | yes | pass | — |
| K1 | Open faults on these figures | none found on the page's figures (02 §12) | pass | — |
| K2 | Action strength | not shown | ask (existing) | out of this reshape; see Risks |

Owner decisions from the asks: D7, D11, D12, D14 below.

---

## 9. What goes / what stays (nothing a reader needs disappears)

| Today | Verdict | Where it goes |
|---|---|---|
| List eyebrow + h1; tab row; band "New investigation" / "Read-only" | moves | title "RCA analysis"; tabs top right; New investigation primary (writers only) |
| Filter band (search, Status, Priority, Target date, Open/closed, phone sheet), Cause chip | moves | card head filters; chip stays |
| Count chips (All, per status, Overdue, Open critical) | moves | 6 KPI cards from the same request; Status filter keeps the per-status choice |
| Investigations table columns | stays | Actions splits into two columns |
| Actions tab filters + table | stays | head filters; row → action page |
| Recommended tab Unit filter, table, Create / Link / Dismiss, dismiss dialog | stays | + Trigger filter; Why recommended split; whole row → event |
| Operator "My RCA actions" | stays | title once |
| `/rca/new` card + three "?" | moves | step form; "?" go |
| Event band, evidence package, similar past investigations | stays | step 1 of the step form |
| New / existing radios, search filters, listbox, Link note | stays | steps 1–3; "Same reason" on by default when coded |
| Loss-line follow-up and its error | stays | outcome screen |
| Workspace eyebrow + "Investigation"; band; ↗ exit | moves | "RCA analysis › <title>"; parent link keeps the list query |
| Case select | stays | compact dropdown top right |
| Export PDF, Export ▾ (JSON, 3 CSV, Copy link) | moves | More menu (Export PDF money roles only, as today) |
| Strip facts, lock chip | moves | label row (+ class, lead) |
| Re-evaluate notice + Dismiss + Reopen link | moves | "!" on status label; Dismiss in More; Reopen… header action |
| Definition-draft notices | stays | one warning row (blocks) / editor page as today |
| Tabs (6) | moves | 5 tabs top right; `/links` → Evidence (`#links`), `#outcome` → Overview |
| Progress stepper | stays | stage line in Next step |
| Progress tiles (browser guide) | goes | Next step lists the server's blockers and advice (D7); the counts stay in their tabs |
| Definition facts, Edit definition, Delete | stays | Problem card; Edit problem; Delete in More |
| Team card | moves | rows of Problem card |
| Workflow: blockers, advice, fix links | moves | Next step card |
| Workflow: textareas, move buttons, disabled reasons beside them | moves | header actions + move dialogs (reason / residual risk); reasons on hover |
| Workflow facts: effectiveness, closure requested / approved (+ self-decided), residual risk, last note, run-hour policy note | moves | "Closure & effectiveness" card |
| "Root cause rule · Coded root causes: 1", "Same-problem events · 4 linked …" | moves | Next step rows (with link to Evidence › Linked records) |
| Definition editor page (+ drafts, team) | stays | "… › Edit problem", hints trimmed |
| Evidence table, type badges | stays / goes | table stays; badges → Type filter |
| Evidence item page | stays | "… › <item>" bento |
| Evidence form | moves | step form; presets removed (D11) |
| Method tiles | stays | + Required badge; descriptions on hover |
| 9 tool pages, their dialogs, conflict alert, save bars, Copy report, Export, checklists "Guide" | stays | "… › <tool>", Save in the header, guide keeps its label |
| Causes card | moves | table + dialog; "Not supported by evidence" label |
| Recommendations card, form page | stays / moves | table; form → dialog; Create investigation task + Tasks → More |
| Action blocks, inline edit, disclosure (completion, baseline, correction, verdict, realized), Create task, Cancel | moves | action table + action record page (Plan · Completion · Effectiveness · Task) |
| Add action disclosure | moves | step form |
| Links table, Show package | moves | Evidence › Linked records; package in a row dialog |
| Add a link card (picker, Advanced reference) | moves | "Link a record…" dialog |
| Outcome card | moves | Overview |
| History table + pager | stays | readable values (D13) |
| 20 "?" | goes | 3 (Next step rules, Effectiveness criteria, Outcome bases) |
| Event "Investigation" dialog | stays | unchanged (already P01); "Create or link investigation" → step form |
| Approvals › RCA closures inline decision | stays | uses the same composition as Overview (Next step + Closure & effectiveness + Outcome) |
| My work › RCA actions, notifications, tasks links | stays | land on the action page instead of an anchor |

---

## 10. Proposed structure (summary; drawn in the HTML)

1. **`/rca` = RCA analysis register.** Title "RCA analysis"; tabs top right Investigations · Actions · Recommended; "New investigation" primary (writers). Investigations: 6 KPI cards from `GET /v2/rcas/summary` (Open investigations 3 · Awaiting closure approval 0 · Past target date 0 · Open critical 0 · Overdue actions 2 · Effectiveness pending 0), each a drill (`?open=true`, `?status=Closure Review`, `?due=overdue`, `?priority=Critical&open=true`, `?tab=actions&mine=false&overdue=true`, `?tab=actions&mine=false&effectiveness=pending`). Card "Investigations": filters in the head (search, Status, Priority, Target date, Open/closed); table Investigation · Status · Priority · Lead · Unit · Trigger · Actions done · Overdue actions · Target close · Opened (the list response carries no consequence class, so no Class column); whole row opens. Unit = header unit (D3). Actions and Recommended tabs: same frame, filters in their card heads.
2. **Start investigation** (`/rca/new`, title "RCA analysis › Start investigation", or "<event> › Start investigation" from an event): step form 1 Starting point (event summary + evidence package + similar; New / Add to existing) · 2 Problem (title, statement) · 3 Scope (unit, consequence class, priority, target close, template) · 4 Review → outcome "Investigation opened" (Open investigation / Back to the event) or the refusal. Existing: 2 Find (Same reason on when coded) · 3 Link note · Review.
3. **Workspace** — title "RCA analysis › Repeated melt gear pump trips"; actions top right by role and stage (primary = the next move; grey: back / reject; More: Export PDF, Export data, Copy link, Create investigation task, Delete…); line 2: label row (Monitoring · High priority · Minor · HDPE Extruder 1 · Lead Farid · Triggered by Stop 1 Nov 08:40 (+6) · No approved loss yet · Target 15 Dec) and the 5 tabs top right.
4. **Overview** — bento: Next step (stage line + blockers of the next move + advice, server) | Problem (statement, class, charter, root cause, team) — then Closure & effectiveness | Outcome.
5. **Evidence** — Evidence items table + Linked records table (events, loss lines, occurrences, work orders with package dialog); Add evidence (step form), Link a record… (dialog).
6. **Analysis** — Methods (tiles, Required badge) | Causes table; tool pages as sub pages.
7. **Actions** — Recommendations table · Actions table; action record page; Add action step form.
8. **History** — readable values.

## 11. Owner decisions (each with a recommendation)

| # | Question | Recommendation | Rule / standard behind it |
|---|---|---|---|
| D1 | `/rca` shows its title "RCA analysis", tabs top right, "New investigation" primary at the far right; filters move into each tab's card head. | **Yes.** | Owner 13 Dec (work pages show their title; tabs top right as My work); 14 Dec card heads. |
| D2 | Replace the status count chips by 6 KPI cards from the existing summary request (Open investigations, Awaiting closure approval, Past target date, Open critical, Overdue actions, Effectiveness pending), each opening its filtered list. | **Yes.** The per-status choice stays in the Status filter. | KPI card rule (P01); each count drills (I19); server figures only (I20); status chips repeat the Status filter. |
| D3 | Header unit: the Investigations, Actions and Recommended lists follow the header unit (server params exist). The KPI cards then need an optional `unitId` on `GET /v2/rcas/summary` (additive API change, OpenAPI snapshot) — or (b) stay plant-wide with a "!" "Whole plant". The header **window** is not applied to these lists. | **(a)**, as Pending approvals did on 13 Dec. Window not applied. | Header unit drives lists (13 Dec); the server's `from`/`to` on `/rcas` filters by linked-event time, which would hide open investigations of older events from a work list. |
| D4 | Start investigation "Add to an existing investigation": tick "Same reason" by default when the event is coded and show open investigations first; on the Recommended row, keep Create / Link / Dismiss. | **Yes** (client default only; server unchanged). A server hint "open investigation on the same reason" on each recommendation can come later. | Live: two "Pelletizer knife wear" recommendations next to the open "Pelletizer knife wear" investigation; repeat-linking is a server rule (asset + mode) the declared events (no asset) never meet. |
| D5 | Workspace title "RCA analysis › <investigation>", one label row (status, priority, class, unit, lead, trigger, approved loss, target), case dropdown top right, ↗ exits gone. | **Yes.** | Section › Page (13 Dec); header states the case once (O2). |
| D6 | Workflow moves in the header by role and stage: primary = the next move (Start the investigation · Move to analysis · Accept and start monitoring… · Request closure… · Approve the closure… · Reopen…), grey = Back to … / Reject the closure…; each move needing text opens a small dialog (reason, or residual risk); the two always-open text boxes go; blockers on hover of a disabled move. | **Yes.** Same transitions, payloads and confirms. | Actions top right (P01, P02 D3); U3/O3; disabled reason on hover. |
| D7 | Replace the browser Progress guide (5 tiles) by a **Next step** card fed only by `GET /readiness`: the stage line, the blockers of the next move with their fix links, advice, coded-root-cause rule, same-problem events. | **Yes.** | I10/I20 (gates from the server; nothing computed in the browser); live contradictions (Analysis "done" while blocked; closed case "open"). Removing a capability → owner's call. |
| D8 | Tabs 6 → 5 in RCA order: **Overview** (Next step, Problem, Closure & effectiveness, Outcome) · **Evidence** (evidence items + linked records) · **Analysis** (methods + causes) · **Actions** (recommendations + actions) · **History**; `/links` redirects to Evidence, `#outcome` to Overview. Tabs top right. | **Yes.** | O1 (why → know → do → did it work → history); linked events are evidence of what happened; outcome answers "did it work". |
| D9 | Actions: a table (Action · Type · Owner · Due · Status · Verification · Verdict) and an **action record page** "<investigation> › <action>" with Plan, Completion (Mark done), Effectiveness (baseline, criteria, verdict, coverage, realized, correction) and Task; owners keep the inline status select; My work, notifications and tasks land on the page. | **Yes.** | Whole row opens the record; facts as bento; C4 (owner, due, status, verifier, evidence, window, verdict together). |
| D10 | Step forms: Start investigation (4 steps), Add evidence (Details · Classification · Request · Files · Review), Add action (Action · Verification plan · Claim · Review); Add recommendation and Add / edit cause as dialogs; Edit problem stays a page. Same fields and payloads; success / failure screens. | **Yes.** | Long forms → step forms (13 Dec); dialogs only what the task needs. |
| D11 | Absence is not a value: new investigation Priority starts "Not set" (needs the create DTO to accept no priority — the column is nullable); evidence form Type, 5P, Severity and Request status start empty. | **Yes** (Priority: small server change, flagged). | rca-sme I16, design system §13.2; K2/K3. |
| D12 | RCA practice: today a root cause with no supporting evidence passes the accept gate (all four HDPE-TRAIN cases; "Repeated melt gear pump trips" reached Monitoring with 0 evidence). Add a server **advice** "Root cause not supported by evidence" for Minor and a **blocker** from Significant up (policy-versioned)? | **Yes, advice now; blocker from Significant up as a policy rule.** UI shows "Not supported by evidence" on such causes in any case. | Standards: a cause is a hypothesis until evidence verifies it (rca-sme P3, I1); CAPA review practice. Server rule = owner's call. |
| D13 | Codes and stored forms off user text in RCA: trigger link reasons in words ("RCA trigger · Long unplanned stop · policy v2" instead of `policy:…@2:duration:…`), cause names without codes (codes only in Configuration › RCA causes), History in plant dates and words ("Root cause written" not "89 characters"), "(gateway)" → "OT". | **Yes.** | 9 Dec rule: codes and backend terms off user-facing text; plant time (I17). |
| D14 | Realized difference while the verdict is "Not enough evidence yet": show "Not verifiable yet (state data covers 0 %)" instead of "0.16 fewer recurrences than expected". | **Yes.** | I6 / S4: a benefit figure needs a verified basis; the closed Reactor R1 case shows both side by side. |
| D15 | Recommended tab: a Trigger filter (server param `trigger` exists), Why recommended in three columns (Trigger · Figure · Policy), whole row opens the event. | **Yes.** | 13 of 19 open rows are one trigger kind; filters top right; one value per cell. |
| D16 | Sub pages (tool, evidence item, action, Edit problem, forms): title "<investigation> › <page>" with the investigation as parent link, label row kept, tab row hidden, Save / Cancel in the header. | **Yes.** | Section › Page; gives the tool canvas the width; locks still visible on the label row. |

## 12. Risks and build notes

- **Routes**: `/links` and `#outcome` move; `#rca-workflow` (re-evaluate links, lock chip, Recommended "Open investigation") must land on Overview › Next step; `/actions#action-<id>` (My work, notifications, tasks, Actions tab) must redirect to the action page. Old links keep working with redirects that keep query and hash.
- **Approvals**: `src/features/approvals/inline/rca-closure-decision.tsx` reuses the Workflow content; after D6/D7 it must reuse Next step + Closure & effectiveness + the move dialogs, one composition.
- **Server changes flagged**: D3 (`unitId` on summary, additive), D11 (create without priority), D12 (advice/blocker rule, policy version). Everything else is UI only.
- **Draft logic**: definition drafts (`use-definition-draft.ts`, retained drafts, 20-draft limit) and the unsaved-changes guard of `/rca/new` must survive the step forms; tool drafts and conflict alerts unchanged.
- **Not checkable live on HDPE-TRAIN**: Closure review (no case), In progress (no case), the RCA closure approval flow and its inline decision, self-decided badge, re-evaluate notice (no recurrence after closure), evidence items, evidence requests and their overdue state, recommendations in a case, a non-writer owner with an open action (leila / omid), approved loss on a case and its loss-line links, templates, the loss-line follow-up error, Delete (every case has links), logic tree / fishbone / fault tree / event diagram content (all "Not started"), Export PDF (blocked).
- **Seed data on screen**: workflow notes "Investigation A: Closed" / "B: Monitoring" / "C: Analysis" are seed text, not UI copy.
- **Observed for the owner** (not UI): FMEA cause row shows RPN 216 with "Priority low" and "Needs action" together (server action-priority method); the Reactor R1 baseline reads "0 known run hours · state data covers 0 % … needs a state mapping for this unit" — effectiveness cannot be verified on Polymerization until a state mapping exists.
- **Tests**: list (`rca-flows`, `rca-ux-flows`, `rca-u3-*`), workspace (`rca-detail-workspace`, `rca-workspace-model`, `case-sections`), workflow (`rca-workflow-model`, `rca-traceability`), new case (`start-rca`), e2e `rca-integration-rca01-03.spec.ts` assert today's texts and tabs; update for the owner's removals only.
