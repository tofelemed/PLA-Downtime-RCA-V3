# Demo guide: the PLA day and the downtime stop, from OT to the certified statement

> Note (12 Dec 2026): the connection page, topics and payloads changed with the MQTT simplification: two topics `<prefix>/pla` and `<prefix>/downtime` in the format of [docs/MQTT_PAYLOADS_FOR_OT.md](MQTT_PAYLOADS_FOR_OT.md), no gateway health, counters or code aliases, and Quarantine is now Rejected messages. Screens below that show those are from 8 Dec.

Traverse Forge on the Marun HDPE plant (tenant HDPE-TRAIN). The 28 and 29 Oct 2026 days were re-seeded on 8 Dec 2026 through the MQTT gateway (`scripts/marun-train/seed-journey-days.ts`). Two OT message types feed the product:

| Use case | OT topic | One message = | Lands as | Who acts | Ends as |
|---|---|---|---|---|---|
| A. PLA (production loss accounting) | `proact/marun/hdpe/pla` (`pla_declared`) | one accounting period of one unit: planned, actual good, shortfall | a **Production loss** event in the Event Hub | operator codes one reason, engineer splits it across reasons, accountant submits, manager approves and certifies | the day's **loss statement** (240 / 208 / 32 / 0) |
| B. Downtime | `proact/marun/hdpe/downtime` (`downtime_stop`) | one stop: unit, equipment, start, end, reason | a **Stop** in the Event Hub | OT closes it by revision, operator codes, engineer merges or splits, manager verifies | reliability, Pareto, RCA, and the **stops cross-check** on the day |

The plant runs **declared mode**: the loss of the day is what OT declares, the reason split (one reason from the operator, refined by the production engineer) is the attribution, and stops are evidence that never change an approved figure. Everything below is real data on the dev stack (`proact` database, web UI `http://localhost:8070`). The production day runs **06:00 → 06:00** plant time (UTC+03:30), so a day window in UTC is `02:30Z → 02:30Z`. Only **HDPE Extruder 1** counts in the plant total; DRY1 and POLY1 feed it.

Logins: `<name>@hdpe-train.mpc`, one shared password (see the testing logins in `CLAUDE.md`). Personas used: **omid** (operator), **leila** (production engineer), **sara** (production accountant), **maryam** and **reza** (managers, approvers; reza certifies), **farid** (reliability engineer), **admin**.

---

## 0. The big picture

```mermaid
flowchart LR
  subgraph OT["OT (PI / MQTT gateway, owned by data engineering)"]
    PLA["pla_declared<br/>one per unit per accounting period<br/>planned · actual good · shortfall"]
    DT["downtime_stop<br/>one per stop<br/>unit · equipment · start · end · reason"]
  end
  subgraph IN["Traverse Forge intake"]
    SUB["MQTT subscribe job<br/>HDPE-TRAIN MQTT gateway"]
    RAW["raw observation<br/>(every message kept)"]
    Q["Quarantine<br/>unknown unit / code, bad schema"]
  end
  subgraph HUB["Event Hub"]
    PLE["Production loss event<br/>pla:MRN-HDPE-EXT1-PLA-20261029-DAILY"]
    STOP["Stops<br/>downtime:MRN-HDPE-EXT1-DT-…"]
  end
  subgraph ACC["Loss accounting (declared mode)"]
    LED["Declared ledger<br/>lines = shortfall × reason share"]
    PER["Production day 2026-10-29<br/>statement · stops cross-check"]
    WF["Submit → Approve → Certify"]
  end
  PLA --> SUB --> RAW --> PLE
  DT --> SUB
  RAW --> STOP
  SUB -. rejected .-> Q
  PLE -- "operator codes<br/>20 t + 12 t" --> LED --> PER --> WF
  STOP -- "evidence only<br/>(union of stopped time × rate)" --> PER
  STOP --> REL["Reliability · Pareto · RCA"]
```

What to say: *"OT tells us how much was lost and when the line stopped. People tell us why. The system keeps the two apart until the day is approved, then freezes it."*

---

## A. PLA: one production day, end to end

### A.1 The OT message we are picking (latest certified day: 29 Oct 2026)

Published on topic `proact/marun/hdpe/pla` (gateway contract 1.0, `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`). First revision `DETECTED`, then the same day again as revision 2 `CONFIRMED` (this is what OT does once the figures are final). Stored as raw observations `pla:MRN-HDPE-EXT1-PLA-20261029-DAILY` revisions 1 and 2.

```json
{
  "message_type": "pla_declared",
  "schema_version": "1.0",
  "event_id": "MRN-HDPE-EXT1-PLA-20261029-DAILY",
  "event_revision": 2,
  "published_at": "2026-12-08T13:40:39.941Z",
  "unit_code": "Extruder1",
  "product_code": "HD5502",
  "cadence": "day",
  "production_date": "2026-10-29",
  "period_start": "2026-10-29T02:30:00Z",
  "period_end": "2026-10-30T02:30:00Z",
  "planned": { "value": 240, "uom": "t" },
  "actual_good": { "value": 208, "uom": "t" },
  "shortfall": { "value": 32, "uom": "t" },
  "measurement_quality": { "flag": "GOOD", "weigher_fault": false },
  "status": "CONFIRMED"
}
```

| Field | What Traverse Forge does with it |
|---|---|
| `event_id` | identity of the period's loss; the event is `pla:MRN-HDPE-EXT1-PLA-20261029-DAILY`, so a resend never duplicates it |
| `event_revision` | higher = newer; revision 2 replaced the status and kept the coding people had already given; a lower revision is ignored |
| `unit_code` / `product_code` | matched to unit **Extruder1** (HDPE Extruder 1, `da0560f4…`) and the accounting product HD5502 "HDPE grade A"; an unknown unit goes to quarantine |
| `cadence` / `period_start` / `period_end` | `day`: OT declared one total for the production day 06:00 → 06:00 (02:30Z → 02:30Z). Extruder1 is accounted per shift from 17 Oct; 28 and 29 Oct are accounted per day (grain request `37f6e564…`, sara requested, reza approved) |
| `planned`, `actual_good`, `shortfall` | the declared figures; the identity check planned − actual = shortfall passed (tolerance 0) |
| `status` | `DETECTED` creates the event; `CONFIRMED` is required before the day can be approved |

### A.2 The journey

```mermaid
sequenceDiagram
  autonumber
  participant OT as OT (MQTT gateway)
  participant TF as Traverse Forge intake
  participant Hub as Event Hub
  participant Omid as omid (operator)
  participant Leila as leila (engineer, splits)
  participant Acc as Loss accounting
  participant Sara as sara (submit)
  participant Mgr as maryam / reza (approve, certify)

  OT->>TF: pla_declared rev 1, status DETECTED (240 / 208 / 32)
  TF->>Hub: Production loss event, uncoded, 32 t
  Omid->>Hub: Edit / code: one reason, MECH-GEARBOX
  Leila->>Hub: Edit / code: split 20 t MECH-GEARBOX + 12 t FEED-STARVED
  Hub->>Acc: declared ledger: two lines, unaccounted 0
  OT->>TF: pla_declared rev 2, status CONFIRMED (same figures)
  TF->>Hub: revision 4 on the event, coding kept
  Sara->>Acc: Recompute, Submit the day (revision, run, content hash)
  Mgr->>Acc: Approve (not the submitter, not the reopener)
  Mgr->>Acc: Certify production day 2026-10-29
  Note over Acc: Statement frozen: Planned 240 · Actual 208 · Shortfall 32 · Unaccounted 0
```

What happened on the real record (event `9ba62a3f…`, period `c1adfd56…`), all on 8 Dec 2026:

| Step | When (UTC) | Who | Where | What you can show |
|---|---|---|---|---|
| Message received | 13:40:26 | OT | Connectivity → connection "HDPE-TRAIN MQTT gateway" → Subscription | counters: received / accepted / duplicate / quarantined; topic `proact/marun/hdpe/#` subscribed, "Connected" |
| Event created | 13:40:27 | source (revision 1) | Event Hub, kind Production loss | "Production loss declared by the plant (gateway)", chip "MQTT · From a connected source", Declared loss 32.00 t · planned 240.00 t · actual 208.00 t, measurement quality GOOD |
| Coded | 13:40:39 | omid (revision 2: MECH-GEARBOX), leila (revision 3: the split; an operator codes one reason, decision 2026-10-30) | Event page → Edit / code | reason split MECH-GEARBOX 20.00 t + FEED-STARVED 12.00 t; "Per reason (on the loss lines)" |
| Confirmed by OT | 13:40:40 | source (revision 4) | Event page → History | OT status CONFIRMED, coding unchanged |
| Submitted, approved, certified | 13:40:47 to 13:40:52 | sara recompute + submit, reza approve, maryam certify | Period page → Review & close | revision 1 |
| Reopened and recertified | **13:40:59 to 13:41:01** | reza revise, sara submit, maryam approve, reza certify | Period page | revision 2 ("Revision 2 · Approved", "Day certified"), reason "Three OT stops of 29 Oct arrived after certification" (GRADE, DRY1 and the 09:30 trip; change proposal `9db365a6…` accepted) |

Screens to open, in order:

1. **omid** → Event Hub, window 29 Oct: `http://localhost:8070/events?from=2026-10-29T02:30:00.000Z&to=2026-10-30T02:30:00.000Z&window=custom`. The Production loss row for 29 Oct (Production day, 32.00, Planned 240.00 · Actual 208.00) sits under the four stops; Total downtime 1 h 29 min.
2. **omid** → the event: `http://localhost:8070/events/9ba62a3f-db2f-4a57-81e7-fe4d97179fcd`. Point at: Declared loss, the two reason lines, "Accounting: approved", OT status CONFIRMED, the History tab (4 revisions: source, coded, coded, source CONFIRMED).
3. **reza** → the production day: `http://localhost:8070/periods/c1adfd56-08f3-4002-9734-b697909d7bc3`. Point at: the waterfall 240 → 208, the statement (Shortfall 32 = net accounted 32 + unaccounted 0), the two declared lines, "Capacity figures not available (declared basis)", "Stops cross-check: 41.53 t recorded in stops", "Revision 2 · Approved". Review & close shows "Restatement of approved revision 1" (no figure changed) and "Day certified".
   The two declared lines read "Approved as calculated": nobody decided them line by line, and the approval settled them at their declared quantity. The day has no production plan (Extruder1 takes its planned figure from OT, `targetSource: declared`), so it opens on its own page, `/periods/<id>`, and an info note at the top says so: "Planned figure from the OT feed — this day has no production plan. Target 240.00 t declared by the source on 29 Oct 06:00 (plant time)."
4. **reza** → Accounting statement: `http://localhost:8070/pla-analytics/statement?from=2026-10-28T02:30:00.000Z&to=2026-10-30T02:30:00.000Z&window=dates`. The rows 28 Oct 240 / 212 / 28 and 29 Oct 240 / 208 / 32, unaccounted 0; "Plant total counts Extruder1. DRY1, POLY1 feed it and are not added." "View accounting" on the event opens the same row.
5. **sara** → the same event page: "Read only" (no Edit / code), sees everything.

The 28 Oct day was taken through the same path: PLA `pla:MRN-HDPE-EXT1-PLA-20261028-DAILY` (event `aaf79386…`, 240 / 212 / 28, leila's split 16.333 t MECH-GEARBOX + 11.667 t ELEC-TRIP), period `7c048f9f…` certified at revision 1 (sara submit, maryam approve, reza certify), stops cross-check 35 t (75 min); its page is `http://localhost:8070/periods/7c048f9f-fc19-4e1a-bbf8-72344805b969`.

### A.3 Live on stage: code a new period's loss

No day after 29 Oct is waiting uncoded on the dev plant: 30 Oct has no PLA message yet, and 1 to 14 Nov carry the test-week shift messages. To show the arrival and the coding live, publish the 30 Oct day shift. Extruder1 is accounted per shift outside 28–29 Oct, so the message uses `cadence` `shift` and `shift_name` `Day` (06:00 → 18:00 plant time). The dev broker's anonymous listener is port 1883 inside `proact-mqtt-1`:

```bash
docker exec proact-mqtt-1 mosquitto_pub -h localhost -p 1883 -q 1 -t proact/marun/hdpe/pla -m '{"message_type":"pla_declared","schema_version":"1.0","event_id":"MRN-HDPE-EXT1-PLA-20261030-SHIFT-DAY","event_revision":1,"published_at":"2026-12-08T15:00:00Z","unit_code":"Extruder1","product_code":"HD5502","cadence":"shift","shift_name":"Day","production_date":"2026-10-30","period_start":"2026-10-30T02:30:00Z","period_end":"2026-10-30T14:30:00Z","planned":{"value":120,"uom":"t"},"actual_good":{"value":107.5,"uom":"t"},"shortfall":{"value":12.5,"uom":"t"},"measurement_quality":{"flag":"GOOD","weigher_fault":false},"status":"DETECTED"}'
```

Set `published_at` to the current time. Within a few seconds the Event Hub lists a new uncoded Production loss for 30 Oct and the "To code" count goes to 1. Then, in two steps: as **omid** (operator), the event → Edit / code → one reason (SPEED-LOSS) → save with a change reason. As **leila** (production engineer), the same event → Edit / code → tick "Split across several reasons" → Tonnes → 7.5 t SPEED-LOSS + 5 t MECH-GEARBOX → save. Operators are not offered the split (decision 2026-10-30; the server answers 403 `REASON_SPLIT_ROLE`). Before coding, the statement reads "net accounted 0 t + unaccounted 12.5 t"; after coding, unaccounted 0. On 30 Oct only the commissioning reason codes are in force (ELEC-TRIP, FEED-STARVED, GRADE-CHANGE, MECH-GEARBOX, QUALITY-DOWNGRADE, SPEED-LOSS); the line codes such as PROC-BLOCKAGE start at 30 Oct 20:30Z.

A resend with the same `event_id` and revision is a duplicate and writes nothing. To take the period to certified it must be CONFIRMED (send revision 2 with `"status":"CONFIRMED"`), then: sara → Recompute and Submit on the period page, maryam → Approve, reza → Certify. That is the exact path the 29 Oct day took.

### A.4 What to say about declared mode

- The figure of record is OT's. Traverse Forge does not recompute it from counters; it checks that planned − actual = shortfall and otherwise raises a review item.
- Coding is the only human input to the number: shortfall × reason share. Uncoded share = **Unaccounted**, and the submit gate warns below 95 % coded (the day certification below 99 %).
- A later OT revision replaces figures, never the coding. A wrong resend of the same revision with other numbers goes to quarantine as `order_conflict`.
- Approval needs separation of duties: the approver is neither the submitter nor the person who reopened the day (reza reopened 29 Oct, so maryam approved revision 2 and reza certified).

---

### A.4 Where several reasons are entered (decision 2026-10-30)

Three places offer "Split across several reasons", and only to the splitting roles (production engineer, reliability engineer, manager approver; SuperAdmin / OrgAdmin).

| Where | Who | What it looks like |
|---|---|---|
| Event Hub list → **Code** on an uncoded row (also the Current stops panel) → tick "Split across several reasons" → Percent or Tonnes (a production loss) / Minutes (an ended stop) → one row per reason, "Add reason", the balance line says when the shares add up | leila | `demo-2026-10-29/split-01-leila-code-dialog-tonnes.png` |
| The same dialog as an operator: one reason code, no split; a stop that already carries a split is shown as stored with "A production engineer, reliability engineer or manager changes its reasons." and Save disabled | omid | `demo-2026-10-29/split-02-omid-code-dialog-single-reason.png` |
| Event Hub list → select rows → **Bulk code** → "Split across several reasons" (percent only, the stops differ in length) | leila | `demo-2026-10-29/split-03-leila-bulk-code-split.png` |
| Event page → **Edit / code** (`/events/:id/edit`) → the reason section at the top of a stop's form (at the bottom of a production loss form): the same choice as the dialog, a stored split comes up as rows, and "Coding note" sits under it; the split and the note are saved with the rest of the form, and the event page then lists every reason with its share | leila | `demo-2026-10-29/split-06-leila-edit-page-split.png`, `demo-2026-10-29/split-09-leila-event-page-after-edit-save.png` |
| The same Edit page as an operator: the stored split is shown as it is with "A production engineer, reliability engineer or manager changes its reasons."; the note stays editable | omid | `demo-2026-10-29/split-07-omid-edit-page-locked-note.png` |

Every coder may add a **Note (optional, in your own words)** in the code dialog and on the Edit page ("Coding note"), beside the code(s): it is shown as "Coding note" on the event page and kept in the history. It never replaces the reason code, which stays the attribution (decision 2026-10-30). (`demo-2026-10-29/split-04-leila-code-dialog-note.png`, `demo-2026-10-29/split-05-omid-event-page-coding-note.png`)

The server is the authority: an operator's `reasonWeights` with two or more reasons, or a re-code that would drop a stored split, answers 403 `REASON_SPLIT_ROLE` (verified 30 Oct on the 30 Oct event and the split 29 Oct event).

## B. Downtime: one stop, end to end

### B.1 The OT message we are picking

Latest fully worked stop: `MRN-HDPE-EXT1-DT-20261028T1535Z` on 28 Oct, 19:05–19:40 plant time (gearbox trip; arrived open without a reason, closed by OT, coded by the operator, verified, re-coded by OT later and kept). Raw observations `downtime:MRN-HDPE-EXT1-DT-20261028T1535Z` revisions 1, 2 (received twice: the second is a duplicate) and 3.

Revision 1, the stop is still running (`end_time` null, no reason yet):

```json
{
  "message_type": "downtime_stop",
  "schema_version": "1.0",
  "event_id": "MRN-HDPE-EXT1-DT-20261028T1535Z",
  "event_revision": 1,
  "published_at": "2026-12-08T13:38:51.020Z",
  "unit_code": "Extruder1",
  "equipment_code": "EXT1-Main",
  "production_date": "2026-10-28",
  "start_time": "2026-10-28T15:35:00Z",
  "end_time": null,
  "impact": "full_stop",
  "schedule_class": "unplanned",
  "description": "Gearbox high vibration trip",
  "status": "OPEN"
}
```

Revision 2 closes it: the same message with `"event_revision": 2`, `"end_time": "2026-10-28T16:10:00Z"` and `"status": "CLOSED"`. Revision 3 (after omid coded and reza verified) adds `"reason_code": "ELEC-TRIP"` and the description "…; OT analysis now reports an electrical trip".

| Field | What Traverse Forge does with it |
|---|---|
| `event_id` | identity of the stop; revision 2 updated the same stop (`4a68da08…`) instead of creating a second one |
| `unit_code` / `equipment_code` | matched to unit code **Extruder1** and asset code **EXT1-Main** ("Main drive and gearbox"); an unknown unit goes to quarantine `unknown_unit`, fixed by a unit alias on the gateway connection and a replay |
| `start_time`, `end_time` | half-open interval, stored UTC; `end_time` null = "Ongoing" in Current stops |
| `reason_code` | codes the stop only while it is uncoded; MECH-GEARBOX gives schedule class Unplanned and OEE component Availability. A different reason sent after a person coded the stop raises the review item "Source now reports a different reason" and changes nothing. A reason not in the code library leaves the stop uncoded with an `unknown_code` quarantine item that resolves when the stop is coded |

### B.2 Downtime types: the reason code decides the class

Every reason code in Master data → Codes carries a default schedule class, which is what the Event Hub shows as Planned / Unplanned / External:

| Reason code | Name | Category | Schedule class | OEE component | Stop on 29 Oct (plant time) |
|---|---|---|---|---|---|
| GRADE-CHANGE | Grade change | Planned | **Planned** | (not an availability loss) | 06:00–06:20 `…-EXT1-DT-20261029T0230Z` (`de4e9692…`) |
| MECH-GEARBOX | Gearbox failure | Mechanical › Drive train | **Unplanned** | Availability | 06:12–06:47 `…-EXT1-DT-20261029T0242Z` (`8d27bb09…`) |
| ELEC-TRIP | Electrical trip | Electrical | **Unplanned** | Availability | 09:30–09:42 `…-EXT1-DT-20261029T0600Z` (`773e1fa3…`); and the DRY1 dryer fan trip 08:00–08:30 `…-DRY1-DT-20261029T0430Z` (`2a28bdd4…`) |
| Starved by upstream (derived) | — | — | **External** | Availability | 08:00–08:30 on Extruder1, derived from the DRY1 stop through the feed route |
| SPEED-LOSS | Reduced extrusion rate | Process | Unplanned | Performance | (slowdown, not a stop) |

Feed starvation is not a code OT sends: when DRY1 stops, Extruder1 is starved, and Traverse Forge derives that from the feed route (DRY1 feeds Extruder1). Causes & Pareto over Extruder1 shows it as "Starved by upstream (derived) — DRY1" (30 min, the largest bar of the day), and the operator's 12 t FEED-STARVED line in the PLA split is the declared side of the same event. On the Event Hub list each row carries its class chip, the asset, source "MQTT" and "Accounting: approved".

```mermaid
flowchart LR
  MSG["reason_code in the message"] --> LIB{"in the code library?"}
  LIB -- yes --> CODED["Stop created coded<br/>class and OEE component from the code"]
  LIB -- no --> UNC["Stop created uncoded<br/>+ quarantine item unknown_code"]
  UNC --> OP["Operator codes it in the Event Hub<br/>(item resolves itself)"]
  CODED --> CLS{"schedule class"}
  OP --> CLS
  CLS --> P["Planned<br/>grade change, maintenance window"]
  CLS --> U["Unplanned<br/>trip, breakdown"]
  CLS --> X["External<br/>starved by upstream (derived), utilities"]
```

### B.3 The life of a stop

```mermaid
stateDiagram-v2
  [*] --> Ongoing: rev 1, end_time null
  Ongoing --> Closed: rev 2 with end_time (OT)
  Ongoing --> Closed: operator "Close stop"
  Closed --> Coded: reason from the message, or operator codes
  Coded --> Verified: manager "Verify coding"
  Coded --> Merged: engineer merges adjacent stops (originals superseded)
  Coded --> Split: engineer splits at a time (original superseded)
  Verified --> [*]
  note right of Coded
    A later OT revision may change start, end, description.
    It never re-codes a coded stop: it raises "Source now reports a different reason".
  end note
```

```mermaid
sequenceDiagram
  autonumber
  participant OT as OT (MQTT gateway)
  participant TF as Intake
  participant Hub as Event Hub
  participant Omid as omid (operator)
  participant Leila as leila (engineer)
  participant Reza as reza (manager)
  participant Day as Production day 2026-10-28

  OT->>TF: rev 1 OPEN, 19:05, no reason
  TF->>Hub: stop 4a68da08, Ongoing, uncoded
  OT->>TF: rev 2 CLOSED, end 19:40, 35 min
  TF->>Hub: same stop closed, 35 min; Current stops (0)
  OT->>TF: rev 2 again (duplicate)
  TF-->>Hub: nothing written, counter duplicate +1
  Omid->>Hub: Edit / code: MECH-GEARBOX
  Leila->>Hub: merge 18:00 + 18:05 stops, split the 16:30 stop at 16:38
  Reza->>Hub: Verify coding → "Coding verified by Reza"
  OT->>TF: rev 3, reason ELEC-TRIP
  TF->>Hub: review item "Source now reports a different reason" (dismiss only)
  Hub->>Day: stop listed on the day; cross-check = stopped time × planned rate
  Note over Day: Loss statement unchanged (declared mode)
```

### B.4 Screens to open, in order

| Step | Persona | URL | What to point at |
|---|---|---|---|
| The feed | admin | `http://localhost:8070/connectivity/connections/944ef5ba-324c-427b-8c7f-6915e066304d` | "Connected", job running, topic `proact/marun/hdpe/#`; counters received / accepted / duplicate / stale / conflict / rejected at decode / quarantined (open) / parked (open) (they restart with the worker); tabs Gateway health, Message types, Code aliases (the Pelletizer1 → Extruder1 unit alias) |
| Today's stops by class | omid | `http://localhost:8070/events?from=2026-10-29T02:30:00.000Z&to=2026-10-30T02:30:00.000Z&window=custom` | Planned (GRADE-CHANGE 06:00), Unplanned (MECH-GEARBOX 06:12, ELEC-TRIP 09:30 on Extruder1, ELEC-TRIP 08:00 on DRY1 "Separation and drying"); all "MQTT"; Total downtime 1 h 29 min |
| Starvation | omid / reza | `http://localhost:8070/downtime/causes?from=2026-10-29T02:30:00.000Z&to=2026-10-30T02:30:00.000Z&window=dates&units=da0560f4-2916-450d-9d30-4012e86fa17e` | "Starved by upstream (derived) — DRY1" 30 min, then MECHANICAL 27 min (first-out: the 06:12–06:20 overlap is charged to the grade change), GRADE-CHANGE 20 min, ELEC-TRIP 12 min = 89 min |
| The worked stop | omid | `http://localhost:8070/events/4a68da08-ff0b-41f5-998c-4801249fd583` | "Stop · 28 Oct 19:05–19:40", 35 min; "MQTT · From a connected source · start, end and asset come from it"; "Coded by Omid", "Coding verified by Reza"; "1 source conflict to decide" (the dismiss-only item; Values shows Reason "Differs from the source": ELEC-TRIP) |
| Unknown reason | omid | `http://localhost:8070/events/e4001baf-12d6-4c27-9577-220a4bc643fd` | arrived as SCREEN-CHANGE (not in the library) on the screen changer → created uncoded with quarantine `cf4b271e…` → omid coded GRADE-CHANGE (class Planned, item resolved) → OT revision 2 corrected the end from 17:12 to 17:15 ("Screen pack change, end corrected by OT") and left the code alone |
| Unknown unit | admin | `http://localhost:8070/connectivity/quarantine/48fe4dfc-3a72-4777-9329-1dee10324a2e` (Connectivity → Quarantine, state any) | "Source not mapped to a unit", delivered value Pelletizer1 → admin added the unit alias Pelletizer1 → Extruder1 on the gateway connection → replay and resolve; the stop `3aad15fe…` then exists on Extruder1, "Resolved" |
| Merge and split | leila | `http://localhost:8070/events?from=2026-10-28T02:30:00.000Z&to=2026-10-29T02:30:00.000Z&window=custom` → select 18:00 and 18:05 → Merge; the 16:30 stop → Split at 16:38 | merged stop `c1bee8e4…` 18:00–18:10 ("Repeat incident"); OT's later end 18:06 for the 18:00 stop landed on its superseded original `4e766708…` (review item, late correction); split parts `716db9b3…` 16:30–16:38 and `344eb624…` 16:38–16:45, both ELEC-TRIP |
| Verify | reza | the worked stop page → Coding verification → Verify coding | "Coding verified by Reza, 8 Dec 17:09" |
| Analysis | omid / leila | Downtime analysis: Overview, Stops & timeline (`/downtime/stops?from=2026-10-28T02:30:00.000Z&to=2026-10-29T02:30:00.000Z&window=dates`), Causes & Pareto, Reliability | Pareto by stopped time per reason; MTBF / MTTR; "Downtime reasons" is the default Pareto on a declared plant |
| RCA trigger | farid | the 29 Oct production loss page | "Investigation recommended: Large lost quantity · lost 32.00 t (limit 2.40 t)" → Create or link investigation. The worked stop shows no recommendation: while revision 1 was open it fired "Long unplanned stop" provisionally, and when OT closed it at 35 min (limit 2 h) the re-evaluation withdrew it (D15) |

### B.5 Live on stage: an open stop that OT closes

Two commands, a minute apart, on the dev broker's anonymous listener (port 1883 inside `proact-mqtt-1`). Use a fresh `event_id` each time you rehearse (the contract's form is `MRN-HDPE-<unit>-DT-<start, UTC, YYYYMMDDTHHMMZ>`), and set `start_time`, `production_date` and `published_at` to a few minutes before now (a start in the future is shown as "ahead of the server clock").

```bash
# 1. the stop starts (end_time null): Current stops shows it as Ongoing
docker exec proact-mqtt-1 mosquitto_pub -h localhost -p 1883 -q 1 -t proact/marun/hdpe/downtime -m '{"message_type":"downtime_stop","schema_version":"1.0","event_id":"MRN-HDPE-EXT1-DT-20261208T1500Z","event_revision":1,"published_at":"2026-12-08T15:01:00Z","unit_code":"Extruder1","equipment_code":"EXT1-Main","production_date":"2026-12-08","start_time":"2026-12-08T15:00:00Z","end_time":null,"impact":"full_stop","schedule_class":"unplanned","reason_code":"MECH-GEARBOX","description":"Gearbox vibration trip","status":"OPEN"}'

# 2. OT closes it: same event_id, higher revision, end_time
docker exec proact-mqtt-1 mosquitto_pub -h localhost -p 1883 -q 1 -t proact/marun/hdpe/downtime -m '{"message_type":"downtime_stop","schema_version":"1.0","event_id":"MRN-HDPE-EXT1-DT-20261208T1500Z","event_revision":2,"published_at":"2026-12-08T15:26:00Z","unit_code":"Extruder1","equipment_code":"EXT1-Main","production_date":"2026-12-08","start_time":"2026-12-08T15:00:00Z","end_time":"2026-12-08T15:25:00Z","impact":"full_stop","schedule_class":"unplanned","reason_code":"MECH-GEARBOX","description":"Gearbox vibration trip","status":"CLOSED"}'
```

To show the uncoded path, send `"reason_code":"SCREEN-CHANGE"` (not in the library): the stop arrives uncoded, Connectivity → Quarantine gets an `unknown_code` item, and it resolves itself the moment omid codes the stop. To show starvation, publish the stop on `"unit_code":"DRY1","equipment_code":"DRY1-DRYER"` instead: Causes & Pareto over Extruder1 then shows "Starved by upstream (derived) — DRY1".

---

## C. Where the two meet: the production day

```mermaid
flowchart TB
  subgraph DAY["Production day 2026-10-29 · HDPE Extruder 1 · revision 2, certified"]
    direction LR
    S["Statement (from the PLA event)<br/>Planned 240 t · Actual 208 t · Shortfall 32 t<br/>MECH-GEARBOX 20 t · FEED-STARVED 12 t · Unaccounted 0"]
    X["Stops cross-check (from the stops)<br/>06:00–06:47 grade change + gearbox (overlap counted once) 47 min<br/>08:00–08:30 starved by DRY1 (derived) 30 min · 09:30–09:42 trip 12 min<br/>89 min × 28 t/h = 41.53 t recorded in stops"]
  end
  PLE["Production loss event"] --> S
  STOPS["Three Extruder1 stops + the derived starvation"] --> X
  S --- X
```

- The statement comes only from the PLA event and the operator's split. Stops add no lines, so a stop that arrives late, is merged, split or re-coded cannot move an approved number.
- The cross-check is the union of the day's stopped time, planned stops and derived starvation included, each second counted once, priced at the planned rate. 32 t declared against 41.5 t of stopped capacity tells the approver the stops over-explain the loss (some stops ran while the line still produced, or the planned rate is conservative). It is information for judgement, shown next to the statement, never booked.
- Both use the same reason-code library, so the day's reason split can be compared with the stop Pareto (20 t booked to the gearbox; the gearbox stop of the day was 35 min, 27 min of it first-out).
- "View accounting" on any stop or loss event opens the day's row in the Accounting statement; the day page lists the stops under the statement.
- When the cross-check should follow new stops on a certified day, a manager reopens (Revise), the accountant recomputes and submits, another manager approves, and the day is certified again: that is revision 2 of 29 Oct (the grade change, the DRY1 trip and the 09:30 trip arrived after revision 1 was certified).
- 28 Oct reads the same way: 240 / 212 / 28, cross-check 75 min = 35 t (the replayed Pelletizer stop bound to Extruder1 15 min, the screen change 15 min, the merged trips 10 min, the worked stop 35 min).

---

## D. Questions you may get

| Question | Answer |
|---|---|
| Why not compute the loss from the stops? | The plant chose declared mode (owner decisions, 27 Oct): OT's figures are authoritative, operators know reasons the stop feed never sees, and stop feeds double-report or miss stops. Computed mode (gap = target − actual, stops priced by time × rate) stays available per plant from an effective date in Settings → Loss accounting. |
| What if OT corrects a day after approval? | A higher `event_revision` updates the event and the day becomes stale when its figures change; a manager reopens, and the day goes through submit / approve / certify again with the history kept. |
| What if the same message is sent twice? | Same `event_id` and revision with the same content: duplicate, nothing written, counter +1. Same revision with other figures (PLA): quarantine `order_conflict`. A lower revision is ignored. |
| What if the unit or the reason code is unknown? | Unit: quarantine `unknown_unit`; admin adds a unit alias on the gateway connection (the code OT sends → the unit code) and replays. Reason: the stop is created uncoded with a quarantine item that resolves itself when an operator codes it. |
| Where does feed starvation come from? | It is derived, not sent: an upstream stop (DRY1) starves the units its feed route supplies (Extruder1). It shows as "Starved by upstream (derived) — DRY1", counts in the cross-check, and is never added to the plant total, which counts Extruder1 only. |
| Who can do what? | omid codes (one reason) and closes stops; leila splits a stop or a day across several reasons, merges and time-splits stops; sara recomputes and submits; maryam and reza approve (never their own submission or reopen) and certify; farid runs RCA; admin manages connections, aliases and replays. |
| Is anything written when a page is opened? | No. Both journeys are covered by read-only Playwright specs (`e2e/pla-declared-mode.spec.ts`, `e2e/downtime-mqtt-journey.spec.ts`, 15 tests, green on 8 Dec 2026 against :8070 / :4004) that abort every mutating request and assert none was attempted. |

---

## E. Reference

| Item | Value |
|---|---|
| Tenant | HDPE-TRAIN `433c1a69-7a32-4b32-ab20-c4139423abd2` |
| Unit / asset | HDPE Extruder 1 `da0560f4-2916-450d-9d30-4012e86fa17e` / EXT1-Main `dc043749-2060-4580-b70a-b464fb1b2f9f` |
| MQTT connection | "HDPE-TRAIN MQTT gateway" `944ef5ba-324c-427b-8c7f-6915e066304d`, profile gateway, topics `proact/marun/hdpe/#` (`pla`, `downtime`, `measurement/Extruder1`); broker `proact-mqtt-1` (the backend subscribes on 1885; live publishing on the anonymous 1883 listener) |
| Seeder | `server/pro-act-backend/scripts/marun-train/seed-journey-days.ts --dev-db [--only setup\|oct28\|oct29]` (idempotent) |
| PLA event 29 Oct | `9ba62a3f-db2f-4a57-81e7-fe4d97179fcd` (`pla:MRN-HDPE-EXT1-PLA-20261029-DAILY`), coded 20 t MECH-GEARBOX + 12 t FEED-STARVED, revision 4 |
| PLA event 28 Oct | `aaf79386-5b60-4069-8cb4-f2bd0b85a589` (`pla:MRN-HDPE-EXT1-PLA-20261028-DAILY`), 240 / 212 / 28, coded 16.333 t MECH-GEARBOX + 11.667 t ELEC-TRIP |
| Production day 29 Oct | period `c1adfd56-08f3-4002-9734-b697909d7bc3`, revision 2 certified 8 Dec 13:41 UTC, cross-check 41.53 t |
| Production day 28 Oct | period `7c048f9f-fc19-4e1a-bbf8-72344805b969`, revision 1 certified 8 Dec 13:39 UTC, cross-check 35 t |
| Plan | `274b143e-d004-45d9-96cc-5ea20c8493a2` (17–18 Oct; a period with a plan opens at `/plans/<plan>/periods/<period>`, the 28 / 29 Oct days without one at `/periods/<period>`) |
| Worked stop 28 Oct | `4a68da08-ff0b-41f5-998c-4801249fd583` (19:05–19:40, MECH-GEARBOX, verified; review item source_reason_changed open) |
| Other 28 Oct stops | screen change `e4001baf…`; merged `c1bee8e4…` from `4e766708…` + `fffa68c5…`; Pelletizer original `3aad15fe…`, split `716db9b3…` + `344eb624…` |
| Quarantine 28 Oct | unknown_unit `48fe4dfc-3a72-4777-9329-1dee10324a2e`, unknown_code `cf4b271e-3da6-4686-aa0a-85409940a214` (both resolved) |
| Stops 29 Oct | planned `de4e9692…`, gearbox `8d27bb09…`, DRY1 (starves Extruder1) `2a28bdd4…`, trip `773e1fa3…` |
| Payload contract | `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` |
| Model explanation | `docs/PLA_DOWNTIME_CURRENT_MODEL.md`, `docs/PLA_DECLARED_MODE_PLAN.md` |
| Screenshots | the split dialogs in A.4: `docs/qa/evidence/demo-2026-10-29/` (taken before the 8 Dec re-seed; the screens are unchanged, the ids differ) |
