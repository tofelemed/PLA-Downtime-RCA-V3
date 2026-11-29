# 05 · Decisions

Answered by the owner on 29 Nov 2026 and recorded in `plans/DECISIONS.md` ("2026-11-29 — Foundation fix plan: owner decisions"). The plan [04_FIX_PLAN.md](04_FIX_PLAN.md) follows these answers. Open points are at the end.

| # | Phase | Question | Decision (owner's answer) |
|---|---|---|---|
| 1 | P0 | Branching | Current work committed; **all phases on one new branch `fix/foundation`** (created 29 Nov) |
| 2 | P0 | Baseline for comparing every phase | The Marun HDPE-TRAIN 1–14 Nov test data, dumped read-only and restored into the throwaway test DB (see F0) |
| 3 | P0 | Fix changes figures of approved days | Approved days unchanged; restatement proposal per day; owner approves month by month |
| 4 | P1 | Time zone owner | The plant |
| 5 | P1 | Production-day start owner | Calendar version in force; must equal a shift start |
| 6 | P1 | Week start | Explicit plant setting at creation (Saturday pre-selected), editable; Tehran rule removed |
| 7 | P1 | Weekend days, month calendar | Editable plant settings used by reports and close; **both Gregorian and Persian supported, plant chooses** |
| 8 | P1 | Time handling | UTC in DB and API; offset required on input; calendar maths on the server; frontend shows plant zone |
| 9 | P2 | Currency | USD only |
| 10 | P2 | Existing IRR values | **Remove them** (via an archive so the migration stays reversible, see F3) |
| 11 | P2 | CSV currency columns | Second pair removed; one USD value column |
| 12 | P3 | Gateway tags | Yes, the gateway publishes anything we ask: `measurement` message type in scope |
| 13 | P3 | PI and other non-MQTT paths | Off in P3, deleted in P8 |
| 14 | P3 | Payload contract fields | As proposed; realistic PI → MQTT samples in [06_MQTT_PAYLOAD_CONTRACT.md](06_MQTT_PAYLOAD_CONTRACT.md) |
| 15 | P3 | Reasons in PLA messages | Both: with or without the reason split |
| 16 | P4 | Shift / day PLA cadence | Per-unit dated setting, both ways, two-person approval, mismatches flagged |
| 17 | P4 | Shift and crew views on a day accounted per day | A friendly note (wording in F4) |
| 18 | P4 | Day cadence on the computed basis | Not for now |
| 19 | P5 | Plant totals | "Counts in plant total" flag per unit |
| 20 | P5 | Grade-change time | Grade changes follow market demand, so the plan has no grade-change time → **transition time is a loss against plan**, split within / over standard (see F5) |
| 21 | P5 | Running product | Payload product → grade-change events → plan → default; grade scope open (F1) |
| 22 | P6 | Unused configuration objects | Delete, reversible migrations |
| 23 | P6 | Impact code | Renamed "cost code" |
| 24 | P6 | Second approver for figure-changing policies | Yes |
| 25 | P6 | Coding-gate defaults | Warn < 95 % shift, warn < 99 % day; plant can block |
| 26 | P6 | Reminder timings | Per-plant setting |
| 27 | P3 | Raw MQTT retention | **30 days** (changed from 7 on 29 Nov; raw is a replay and audit buffer, parsed events are kept permanently; see F2) |
| 28 | — | Out of scope for now | As proposed |
| 29 | — | Execution and testing | As proposed; tests use a realistic HDPE petrochemical example |
| 30 | P5/P7 | Flow map in use? | Not answered; the Marun data has POLY1 → DRY1 → Extruder1 → BAG1, so yes (F6) |

## Follow-up (29 Nov) — confirm or replace

| # | Topic | Why it needs a word | Proposed decision | Your answer |
|---|---|---|---|---|
| F0 | Baseline source (#2) | You asked which is better: the Marun data or a fresh seed. The 1–14 Nov stops, declared days, approvals and investigations were created partly over MQTT and by hand with scratch scripts that are not in the repo, so a seed cannot rebuild them exactly | Use the Marun HDPE-TRAIN data: pg_dump the dev DB (read-only) → restore into `proact-test-postgres` → baseline and all recalculations there. The dev DB is never recalculated. I start the containers only after your "go" | |
| F1 | Grade scope (#21) | A grade code like HD5502 is a company product: the same code and spec at every Marun plant that makes it. What differs per plant/line is its rate, transition times, plan and price. Today products belong to one plant; organisation products exist but cannot be planned | **Grade catalogue at organisation level** (one code, name, family, spec), each plant enables the grades it makes; rates, transition standards, plans and prices stay per unit. Built in P5; HDPE-TRAIN's grades move to the Marun catalogue | |
| F2 | Data after the 30-day raw window (#27) | Raw messages are only for replay and audit. Recalculating an old day must not need them | Parsed events kept permanently; measurement samples kept 90 days; per-period actuals summaries stored permanently so any restatement works without raw data. Corrections older than 30 days arrive as a new revision from the gateway and still apply | |
| F3 | Removing IRR data (#10) | Approved valuation rows are locked by design, and every migration must be reversible | One migration copies IRR rows and FX rates into an `archive` schema, deletes them, drops the FX table; `down` restores. The archive is dropped at the end of the fix work after you check it | |
| F4 | Wording for day-accounted days (#17) | You asked for friendly text | "This day was recorded as one daily total, so there are no separate shift or crew figures. Open the day to see its totals." | |
| F5 | Grade-change time (#20) | Confirming my reading of your answer | Every grade change costs plan output (the plan does not schedule it). It shows as **transition loss**, split into "within standard" (normal for that grade pair) and "over standard" (the part to improve). HDPE-TRAIN's policy moves to `loss` with a new version | |
| F7 | Where settings live (owner, 29 Nov: "should be in .env, not hardcoded") | Two kinds of setting: server operation vs plant business rules. CLAUDE.md also forbids me editing `.env*` files | **Operational** values (retention, job intervals, batch sizes, look-back windows, timeouts, retries, MQTT session) → `.env`, one validated config module (task 0.5). **Plant business rules** (reminders, coding gates, micro-stop, RCA triggers, cadence, flow look-back) → plant settings in the DB, versioned and approved, because they differ per plant and need an audit trail. I add new keys with defaults to `.env.example` and `docker-compose.yml` (permission for those two files only); your real `.env` files stay yours | |
| F8 | When does Marun's production day start? | Today two values disagree: the HDPE calendar has shifts A 06–14, B 14–22, C 22–06 (day starts 06:00), but the loss-accounting policy and today's OT day feed cut days at 00:00. A day message can replace three shift messages only if the day equals the three shifts | **06:00 → 06:00 Tehran** (the shift calendar); the gateway sends day windows 02:30Z → 02:30Z. If Marun really reports 00:00 → 24:00, the shift times must change instead | |
| F9 | Choices in the payload contract ([06](06_MQTT_PAYLOAD_CONTRACT.md)) | Beyond your field list | Shortfall is signed (negative = overproduction, never a loss); PLA status DETECTED / CONFIRMED / CORRECTED, plus CANCELLED for a withdrawn event or one replaced by a day message; `published_at` added for clock checks; unknown fields refused (new field = new `schema_version`); PI point names illustrative until the data team sends the real list | |
| F6 | Flow map (#30) | Unanswered; the data answers it | Flow map is in use → flow fixes in P7; automatic "starved by upstream" replaces the manually entered "No powder feed" stops for new data | |
