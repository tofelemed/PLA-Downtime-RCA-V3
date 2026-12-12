# MQTT simplification plan

11 Dec 2026. Read-only analysis; no code has been changed. Payloads to send to OT: [MQTT_PAYLOADS_FOR_OT.md](../docs/MQTT_PAYLOADS_FOR_OT.md).

## Recommendation

- **Two topics only:** `downtime` and `pla`. Drop `status` (gateway heartbeat) and `measurement` (tag samples).
- **Connection page: 7 tabs become 1 page.** Enhanced historian, Source priority, Unit state and the signal pages go too.
- **Keep the storage path:** save before acknowledging, revisions, rejected messages with Try again.
- Removes roughly 4,000 lines without dropping `measurement`, and about 5,000 more with it (estimate, tests excluded).

**One decision is yours before we start: dropping `measurement` changes OEE (section 4).**

## 1. Screens

| Screen today | Action | Why |
|---|---|---|
| Connection → **Gateway health** | **Remove** | Heartbeats, alerts and point lists are not needed. The last message time per topic moves to the connection page |
| Connection → **Message types** | **Remove** | Static list of the contract |
| Connection → **Code aliases** | **Remove** | OT sends our codes |
| Connection → **Setup readiness** | **Remove** | Go live already checks setup |
| Connection → **Quarantine** | **Remove** | Duplicate of the main list |
| Connection → **Signals**, New signal page | **Remove with `measurement`** | Nothing left to bind |
| **Enhanced historian** | **Remove with `measurement`** | No samples to plot |
| **Source priority** | **Remove with `measurement`** | Only ranks measured sources. See trap 2 |
| **Unit state** (Production rules) | **Remove with `measurement`** | Reads run-state samples. See trap 1 |
| New connection wizard (3 steps) | **Simplify to one form** | Name, broker, user, password, topic prefix. TLS under Advanced. Event id prefix, PLA units and due times go |
| Connection → **Subscription** | **Keep, simplify** | Connected or not, last PLA message, last downtime message, received and rejected counts, Pause, Test. Today: 6 facts, 8 counters, technical details |
| Connectivity → **Connections** | **Keep** | |
| Connectivity → **Quarantine** | **Keep**, rename to "Rejected messages" | Reason, payload, **Try again**, **Dismiss** |

Also remove the three feed notifications (gateway offline, PLA missing, PLA not confirmed). A period with no PLA already cannot be submitted, and one not confirmed cannot be approved.

**Must have:** connection list, connection form, connection page, rejected messages.

## 2. Backend

| Part | Action |
|---|---|
| Heartbeat, feed monitor, alerts, gateway-health API | Remove |
| Closed schemas, schema version, `message_type`, event id prefix and stale-date checks | Replace with one tolerant parser per topic: required fields plus the time checks |
| Code aliases | Remove. Unknown unit → rejected. Unknown reason, equipment or product → stored without it, no rejected row |
| Subscription | Two exact topics instead of `prefix/#` |
| Measurement handlers, signals | Remove if section 4 is agreed. Keep stored samples: recalculating old periods reads them |
| Save-before-acknowledge, revisions, Try again, encrypted password, PLA reason split | **Keep** |
| Subscription host and lease | **Keep.** It works, and production may run more than one process |

## 3. Where the CPA note does not fit Forge

| The note says | In Forge |
|---|---|
| The message path is shared with PI | PI is already removed (P8); the path is MQTT only. Still keep it, because **Try again** replays from it |
| Drop the duplicate-feed check | **Keep it.** An event is identified by connection + `event_id`, so two connections on one topic would store every stop twice (`event-ingest.service.ts`, `findSourceEvent`) |
| Map field names in configuration | Not needed: OT sends our format |
| Alert when no message for X minutes | No. A healthy plant can go days without a stop |
| Ignore the same revision | Ignore it if identical. If the values differ, reject it, or a correction is lost silently |

## 4. Decision: drop `measurement`?

**Recommended: yes.** Extruder1, the only unit with calculated periods on HDPE-TRAIN, already takes its planned, actual and loss figures from PLA messages. What changes:

| Today, from measurements | Without them |
|---|---|
| Availability, MTBF, downtime | Still work, from downtime messages (after trap 1) |
| OEE, performance, quality | **Go blank** unless changed, because they use the meter readings (your decision, 8 Dec). **Fix:** calculate OEE from the PLA `actual_good_t`. Performance and quality stay blank, as they need reject tonnes |
| Automatic stop and slowdown detection | Gone. OT sends them, or people enter them |
| Historian trends | Gone |

If you want to keep performance, quality or trends, `measurement` stays and so do the screens marked "with `measurement`". Everything else in this plan still applies.

## 5. Traps

1. **Unit state mapping.** Extruder1 has one in force. If samples stop and it stays open, all time counts as unknown and availability goes blank. End it on the switch date.
2. **Source priority approval.** Every period calculation needs an approved version, even for PLA units, and Go live checks it. Make it an automatic default **before** removing the page, or a new plant cannot calculate.
3. **Duplicate detection.** It compares the whole message except `published_at`. Compare only the fields we read, or an extra OT field that changes on every send (such as `seq`) gets good messages rejected.
4. **Order of change.** Today's parser rejects the new format. Deploy step 2 before OT switches.

## 6. Steps

| Step | Work | Done when |
|---|---|---|
| 0 | You decide section 4. OT confirms the payloads | Both answered |
| 1 | Remove Gateway health, Message types, Setup readiness, the per-connection Quarantine tab, alerts and heartbeat. Simplify the form and connection page | Pages checked under each role |
| 2 | New parsers for the two topics; remove aliases; update the seeders and tests that publish the old format | Tests pass for each rejection, and for new, higher, same and lower revisions |
| 3 | If agreed: OEE from PLA, traps 1 and 2, then remove measurement and its screens | Old periods recalculate to the same loss figures; OEE is not blank |
| 4 | Try it with OT on the lab broker, then switch | A stop sent while Forge is restarting still appears in the Event Hub |
| 5 | One release later: drop the unused tables | Migration with `down` |

Steps 1 and 2 remove API routes, so the OpenAPI snapshot changes. The new OT document replaces `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` at step 4.

## 7. Build checklist (owner go-ahead 12 Dec 2026, branch `feat/mqtt-simplify`)

- [x] T1 BE: remove `status` topic, gateway status, feed monitor, alerts, gateway-health API, feed notifications; connection view gains the last message per topic (`lastMessages`; migration 1795930000000 drops `gateway_status` and `gateway_feed_alerts`; OpenAPI snapshot left for T7)
- [x] T2 FE: connection page without tabs; simpler subscription card; one-form connection editor; Rejected messages; feed notification texts gone (the form still sends an event id prefix derived from the topic prefix until T3 drops the requirement; e2e specs updated, not run)
- [x] T3 BE: flat parsers for `downtime` and `pla`; aliases, closed schemas, version / prefix / stale checks removed; two exact topics; content hash over read fields; seeders and tests on the new format
- [x] T4 BE: `measurement` intake, point issues and preview removed (migration 1795946000000 drops `gateway_point_issues`; `POST /v2/signals` refuses 422 SIGNAL_BINDING_REMOVED; `mqtt-preview` route gone; seeders publish no samples; OpenAPI snapshot left for T7)
- [x] T5 BE: declared OEE good output from PLA; source priority no longer needed to calculate or go live; readiness checks trimmed; unit-state cutover script (KPI engine 2.15.0, label "from declared production"; no approved source priority → `SOURCE_AUTHORITY_DEFAULT`, no draft seeded; `signals`, `state_mapping`, `authority`, `state_coverage`, `output_coverage`, `code_mapping` gone; `npm run mqtt:end-unit-state-mappings`, runbook §9; not run against any database)
- [x] T6 FE: Signals, New signal, Enhanced historian, Source priority, Unit state pages and setup steps removed
- [x] T7 OpenAPI snapshot, generated types, e2e specs, docs (snapshot and `schema.d.ts` regenerated; the form sends only `kind` and `topicPrefix`; dead config keys `MQTT_MAX_PAST_DAYS`, `MQTT_MAX_PUBLISHED_AGE_DAYS`, `MQTT_SAMPLE_STALE_DAYS`, `FEED_MONITOR_LOOKBACK_HOURS` and the stored-topic check removed, `.env.example` lines left for the owner; declared OEE texts say "from declared production"; a pending source priority draft links to `/connectivity`; INT-05 drops its `alarms` message, never delivered on two exact subscriptions; plant-date check moved to `/setup/loss-accounting`; contract 1.0 docs and schemas marked superseded; e2e not run)
- [ ] Phase exit: review, full suites in chunks, integration, role check on screen
