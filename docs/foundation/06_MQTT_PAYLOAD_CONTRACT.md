# 06 · MQTT payload contract: PI gateway → Traverse Forge

> **Superseded (owner decision 12 Dec 2026):** OT now publishes only `<prefix>/pla` and `<prefix>/downtime` in the flat format of [docs/MQTT_PAYLOADS_FOR_OT.md](../MQTT_PAYLOADS_FOR_OT.md). The `status` and `measurement` topics, `schema_version`, `message_type`, `published_at`, the event-id prefix and the closed JSON schemas of this contract are no longer read. Kept as history.

| | |
|---|---|
| Audience | The data engineering team that owns AVEVA PI, the AF analytics, the PI-to-MQTT gateway and the broker |
| Status | Draft 1.0 for review, 29 Nov 2026. Replaces `docs/MQTT_FEEDS_PAYLOADS.md` (26 Oct template) and `docs/MQTT_OT_CONTRACT.md` (v0.1) for the HDPE gateway |
| Plant | Marun, HDPE line (Traverse Forge plant HDPE-TRAIN), time zone Asia/Tehran (UTC+03:30, no daylight saving) |
| Basis | Owner decisions 12–16 and 27 ([05_DECISIONS_NEEDED.md](05_DECISIONS_NEEDED.md)); fix plan Phase 3 tasks 3.3–3.8 and Phase 4 tasks 4.6–4.7 ([04_FIX_PLAN.md](04_FIX_PLAN.md)); `plans/DECISIONS.md` "2026-11-15 — Marun only" |
| Words | **must** = Traverse Forge rejects or flags the message otherwise; **should** = recommended |

Traverse Forge only subscribes. Everything from PI to the broker belongs to the data engineering team. The gateway is the only OT source (K1). There are four message types, each with one JSON Schema, and the schemas hold only the fields the owner approved.

---

## 1. Overview

```mermaid
flowchart LR
  subgraph OT["OT network: data engineering team"]
    DA["PI Data Archive PIDA-MARUN<br/>points MRN.HDPE.*"]
    AF["PI AF PIAF-MARUN / HDPE<br/>analytics · event frames"]
    GW["PI-to-MQTT gateway<br/>client mrn-hdpe-pi2mqtt-gw01"]
    DA --> AF
    DA --> GW
    AF --> GW
  end
  BR["MQTT broker<br/>TLS 8883 · QoS 1"]
  subgraph TF["Traverse Forge: subscriber only"]
    SUB["Subscriber<br/>client proact-&lt;connection id&gt;"]
    VAL["JSON Schema 1.0<br/>time · revision · code rules"]
    OUT["Events · samples · feed health"]
    Q["Quarantine · review items"]
    SUB --> VAL --> OUT
    VAL --> Q
  end
  GW -- "publish proact/marun/hdpe/…" --> BR
  BR -- "subscribe proact/marun/hdpe/#" --> SUB
```

### 1.1 Message types and topics

Topic scheme: `proact/<site>/<plant>/<message_type>[/<unit_code>]`

| `message_type` | Topic | Retain | When published | Traverse Forge creates |
|---|---|---|---|---|
| `pla_declared` | `proact/marun/hdpe/pla` | no | Within 30 min of each shift end (or day end, under day cadence), then on every status change or correction | One declared production-loss event per unit and shift (or day) |
| `downtime_stop` | `proact/marun/hdpe/downtime` | no | When a stop opens, when it closes, on every later change; every open stop again after a gateway restart | One stop (open while it has no end) |
| `measurement` | `proact/marun/hdpe/measurement/<unit_code>` | no | One batch per unit at most every 60 s | Measurement samples (totaliser, rate, run state) |
| `gateway_status` | `proact/marun/hdpe/status` | **yes** | On connect, every 60 s (heartbeat), when the PI link changes; also the Last Will | Feed health (online / offline, last heartbeat) |

Topic rules:
- `site` and `plant` are lower case (`marun`, `hdpe`).
- The depth is fixed for each type. Only `measurement` has the unit level.
- The `<unit_code>` level must equal the payload's `unit_code`.
- Levels use ASCII letters, digits, `-` and `_` only.
- The topic and the payload must agree on `message_type` and `unit_code`, or the message is quarantined `topic_shape`.
- The plant (tenant) comes from the Traverse Forge connection, never from the payload.

### 1.2 Transport

| Item | Rule |
|---|---|
| Protocol | MQTT 5.0 preferred. 3.1.1 is accepted, but it has no Will Delay or session expiry properties |
| Security | TLS 1.2 or 1.3 on port 8883; the CA certificate is handed over out of band. The gateway user may only publish to `proact/marun/hdpe/#`; the Traverse Forge user may only subscribe to it |
| QoS | The gateway publishes at QoS 1. Traverse Forge subscribes at QoS 1 with a persistent session (clean start false, session expiry 86 400 s) and acknowledges a message only after it is committed to the database |
| Retain | `gateway_status` only. Every other type is published with retain = false |
| Payload | One UTF-8 JSON object per message, at most 64 KiB, with no root array and no compression |
| Client ids | The gateway uses `mrn-hdpe-pi2mqtt-gw01` (stable and unique). Traverse Forge uses `proact-<connection id>`. Never reuse either id from a test tool: the broker evicts the live session |
| Keepalive | 30 s on the gateway, so the broker detects a lost gateway in about 45 s |
| Last Will (LWT) | Topic `proact/marun/hdpe/status`, QoS 1, retain true. The payload is the OFFLINE status message (§3.4). Set Will Delay Interval to 30 s (MQTT 5) so a quick reconnect does not flap |
| Clock | The gateway is NTP-synchronised with drift under 1 s. Every time is the PI time in UTC, not the publish time (except `published_at`) |

---

## 2. Common envelope

| Field | Type | PLA | DT | MEAS | STATUS | Rule | Example |
|---|---|---|---|---|---|---|---|
| `schema_version` | string | ✓ | ✓ | ✓ | ✓ | `"1.0"`. The schema is closed: an unknown field is refused. A new field needs a new version agreed first | `"1.0"` |
| `message_type` | enum | ✓ | ✓ | ✓ | ✓ | `pla_declared` · `downtime_stop` · `measurement` · `gateway_status`; must match the topic | `"pla_declared"` |
| `event_id` | string ≤ 96 | ✓ | ✓ | ✓ | — | Namespaced, unique across sites, upper case: `<SITE>-<PLANT>-<UNIT>-<TYPE>-<key>`. Minted once, never reused, never changed by a correction | `"MRN-HDPE-EXT1-PLA-20261103-SHIFT-NIGHT"` |
| `event_revision` | integer ≥ 1 | ✓ | ✓ | ✓ (= 1) | — | Increases on every content change; gaps are allowed. The same revision with different content is a conflict | `2` |
| `published_at` | instant | ✓ | ✓ | ✓ | ✓ | When the gateway built the message (UTC, `Z`) | `"2026-11-03T14:42:10Z"` |
| `unit_code` | code | ✓ | ✓ | ✓ | — | Traverse Forge unit code: `POLY1`, `DRY1`, `Extruder1`, `BAG1` | `"Extruder1"` |
| `production_date` | date | ✓ | ✓ | — | — | Gregorian `YYYY-MM-DD`: the operational day that contains the window or stop start | `"2026-11-03"` |
| `pi_source` | object | opt | opt | — | — | PI provenance, stored as sent; never changes a figure (§2.3) | see §3 samples |

`gateway_status` is a retained current-state message. It is keyed by `gateway_id` + `boot_id` instead of an event id. `measurement` carries no `production_date`: each sample has its own timestamp, and Traverse Forge dates it in the plant calendar.

### 2.1 Time rules (every instant field)

- RFC 3339 with `Z` (preferred) or `±HH:MM`. These forms are refused: `+0330`, a time with no offset (`2026-11-03T06:00:00`), epoch numbers, and the PI open-frame sentinel `9999-12-31T23:59:59Z`.
- Precision is at most milliseconds. PI keeps 100 ns ticks, so truncate them.
- Windows are half-open `[start, end)`: the end is the next boundary (`…T14:30:00Z`), never `…T14:29:59Z`.
- PLA boundaries are whole minutes (seconds `00`, no fraction).
- Durations are never sent; Traverse Forge computes them in seconds.
- **HDPE-TRAIN calendar (owner, F8):** two 12-hour shifts, `Day` 06:00–18:00 (02:30Z–14:30Z) and `Night` 18:00–06:00 Tehran (14:30Z–02:30Z the next day).
- A production day runs 06:00 → 06:00 Tehran (02:30Z → 02:30Z), so it is the union of the Day and Night shifts. The Night shift belongs to the date it starts (Night of 3 Nov: `2026-11-03T14:30:00Z` → `2026-11-04T02:30:00Z`, `production_date` `2026-11-03`).

### 2.2 `event_id` keys

Unit tags in ids are `POLY1`, `DRY1`, `EXT1` and `BAG1`. The id is opaque to Traverse Forge except for its prefix, which must equal the connection's namespace `MRN-HDPE-`.

| Type | Key | Example |
|---|---|---|
| `pla_declared`, shift | production date + `SHIFT-` + shift name in upper case | `MRN-HDPE-EXT1-PLA-20261103-SHIFT-NIGHT` |
| `pla_declared`, day | production date + `DAILY` (never `DAY`, which is a shift name) | `MRN-HDPE-EXT1-PLA-20261104-DAILY` |
| `downtime_stop` | Original start in UTC to the minute, plus `-2`, `-3` … if two stops on the unit start in the same minute. The id keeps the original start even if a later revision corrects it | `MRN-HDPE-EXT1-DT-20261103T1205Z` |
| `measurement` | End of the batch in UTC | `MRN-HDPE-EXT1-MEAS-20261103T120600Z` |

### 2.3 `pi_source` (optional, provenance only)

| Field | Example |
|---|---|
| `data_archive` | `"PIDA-MARUN"` |
| `af_server` / `af_database` | `"PIAF-MARUN"` / `"HDPE"` |
| `element_path` | `"\\\\PIAF-MARUN\\HDPE\\Marun\\Polymer\\Line1\\Extruder1"` (JSON-escaped) |
| `event_frame_template` | `"PLA Shift Declaration"`, `"PLA Day Declaration"`, `"Downtime"` |
| `event_frame_id` | AF event frame GUID, e.g. `"3b9f6c2e-8d41-4f0a-9c7e-5a2d1e60b4f3"` |
| `points` | PI point names the figures came from, e.g. `["MRN.HDPE.EXT1.FQ1001.TOT"]` |

### 2.4 Shared definitions: `common.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.traverse-forge.local/mqtt/1.0/common.schema.json",
  "$defs": {
    "schema_version": { "const": "1.0" },
    "event_id": { "type": "string", "maxLength": 96, "pattern": "^[A-Z0-9]+(-[A-Z0-9]+){4,7}$" },
    "revision": { "type": "integer", "minimum": 1 },
    "instant": { "type": "string",
      "pattern": "^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]{1,3})?(Z|[+-][0-9]{2}:[0-9]{2})$" },
    "boundary": { "type": "string",
      "pattern": "^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:00(Z|[+-][0-9]{2}:[0-9]{2})$" },
    "date": { "type": "string", "pattern": "^(19|20)[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$" },
    "code": { "type": "string", "pattern": "^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$" },
    "uom": { "type": "string", "pattern": "^[A-Za-z0-9/%°._-]{1,16}$" },
    "quantity": { "type": "object", "additionalProperties": false, "required": ["value", "uom"],
      "properties": { "value": { "type": "number" }, "uom": { "$ref": "#/$defs/uom" } } },
    "pi_source": { "type": "object", "additionalProperties": false, "properties": {
      "data_archive": { "type": "string", "maxLength": 64 },
      "af_server": { "type": "string", "maxLength": 64 },
      "af_database": { "type": "string", "maxLength": 64 },
      "element_path": { "type": "string", "maxLength": 512 },
      "event_frame_template": { "type": "string", "maxLength": 128 },
      "event_frame_id": { "type": "string",
        "pattern": "^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$" },
      "points": { "type": "array", "maxItems": 20, "items": { "type": "string", "maxLength": 256 } } } }
  }
}
```

The schemas check shape only. Calendar validity (`2026-11-31`), the order of times and code lookups are checked by Traverse Forge (§4).

### 2.5 What changes from today's feed (26 Oct template)

| Today | Contract 1.0 |
|---|---|
| `unit`, `equipment` | `unit_code`, `equipment_code` |
| `plan.planned_production_t`, `production.actual_good_production_t`, `production.shortfall_t`, optional `uom` (default `t`) | `planned`, `actual_good`, `shortfall`, each `{ value, uom }`; the unit of measure is required and has no default |
| `event_revision` optional | Required on every message |
| `production.measurement_quality` (string) | `measurement_quality { flag, weigher_fault, note }` |
| `plant`, `event_type`, `plan.*`, `duration_min` | Removed. The topic and `message_type` replace the first two; the duration is computed |
| — | Added: `message_type`, `published_at`, `cadence`, `shift_name`, `product_code`, `reasons`, `schedule_class`, `impact` |
| `pi_source.actual_tag`, `pi_source.event_frame_id` | `pi_source` block (§2.3) |
| `DETECTED` / `CONFIRMED` (others free text) | Closed vocabulary (§3.1) |

---

## 3. Message types

### 3.1 `pla_declared`: declared production loss per shift or day

**Purpose.** The plant's own declaration of planned, actual good and shortfall output for one unit over one shift (normal) or one day (when the weigher is faulty). It becomes one declared production-loss event, matched to the Traverse Forge period by unit + `production_date` (+ `shift_name`) and never by exact window equality (task 4.6). HDPE-TRAIN sends it for **Extruder1** only, because Extruder1 owns the production account.

| Field | Type | Req | Rule |
|---|---|---|---|
| envelope | — | ✓ | §2 (`event_id`, `event_revision`, `published_at`, `unit_code`, `production_date`) |
| `cadence` | `shift` \| `day` | ✓ | The grain of this message. Day is used while the weigher is faulty |
| `shift_name` | code | when `cadence` = `shift` | The calendar shift name (`Day`, `Night`); must be absent for `day`. Not an enum in the schema: an unknown name is flagged (§4.2), and a calendar change needs no new schema version |
| `period_start`, `period_end` | boundary | ✓ | The shift or day window in UTC, half-open |
| `product_code` | code | ✓ | The grade that ran, e.g. `HD5502` (28 t/h). For a grade change inside the window, see open point 3 |
| `planned` | quantity | ✓ | Planned output for the window (HD5502: 12 h × 28 t/h = 336 t per shift, 672 t per day) |
| `actual_good` | quantity | ✓ | Actual good output, ≥ 0 |
| `shortfall` | quantity | ✓ | `planned − actual_good`, signed. A negative value means overproduction (stored, never a loss) |
| `status` | enum | ✓ | See the vocabulary below |
| `reasons` | array | opt | Loss split by reason: each item is `reason_code` + `quantity`, or `reason_code` + `share` (fraction of the shortfall, 0–1). All items use the same kind. Σ ≤ shortfall (or Σ share ≤ 1); the remainder stays uncoded |
| `measurement_quality` | object | opt | `flag` (`GOOD` \| `QUESTIONABLE` \| `SUBSTITUTED` \| `BAD`, the PI flag of the actual), `weigher_fault` (boolean), `note` (≤ 500 characters) |
| `pi_source` | object | opt | §2.3 |

`planned`, `actual_good` and `shortfall` must use the same unit of measure, and it must match the unit's production profile (HDPE-TRAIN: `t`).

**Status vocabulary** (each status change is a new revision):

| `status` | What produces it in PI | Traverse Forge state | Effect |
|---|---|---|---|
| `DETECTED` | AF analysis closes the declaration event frame at the window end | reported | Event created or updated. The period cannot be approved yet (`DECLARED_NOT_CONFIRMED`) |
| `CONFIRMED` | The shift supervisor acknowledges the event frame in PI (AF acknowledgement) | confirmed | The period may be approved |
| `CORRECTED` | The figures change after `CONFIRMED` and are acknowledged again | revised | Figures replaced; counts as confirmed. If the period is already approved, a restatement proposal is raised (decision 3) |
| `CANCELLED` | The event frame is deleted or voided in PI (wrong unit, or replaced by a day message) | withdrawn | Event retracted; people's coding stays in the history |

A correction that nobody has confirmed yet is sent as `DETECTED` with a higher revision, which puts the event back to reported. A reason split in the message prefills the coding; people may still edit it, and their edits are recorded as overrides (decision 15).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.traverse-forge.local/mqtt/1.0/pla_declared.schema.json",
  "type": "object", "additionalProperties": false,
  "required": ["schema_version", "message_type", "event_id", "event_revision", "published_at", "unit_code",
    "production_date", "cadence", "period_start", "period_end", "product_code",
    "planned", "actual_good", "shortfall", "status"],
  "properties": {
    "schema_version": { "$ref": "common.schema.json#/$defs/schema_version" },
    "message_type": { "const": "pla_declared" },
    "event_id": { "$ref": "common.schema.json#/$defs/event_id" },
    "event_revision": { "$ref": "common.schema.json#/$defs/revision" },
    "published_at": { "$ref": "common.schema.json#/$defs/instant" },
    "unit_code": { "$ref": "common.schema.json#/$defs/code" },
    "production_date": { "$ref": "common.schema.json#/$defs/date" },
    "cadence": { "enum": ["shift", "day"] },
    "shift_name": { "$ref": "common.schema.json#/$defs/code", "examples": ["Day", "Night"] },
    "period_start": { "$ref": "common.schema.json#/$defs/boundary" },
    "period_end": { "$ref": "common.schema.json#/$defs/boundary" },
    "product_code": { "$ref": "common.schema.json#/$defs/code" },
    "planned": { "$ref": "common.schema.json#/$defs/quantity" },
    "actual_good": { "$ref": "common.schema.json#/$defs/quantity" },
    "shortfall": { "$ref": "common.schema.json#/$defs/quantity" },
    "status": { "enum": ["DETECTED", "CONFIRMED", "CORRECTED", "CANCELLED"] },
    "reasons": { "type": "array", "minItems": 1, "maxItems": 20, "items": {
      "type": "object", "additionalProperties": false, "required": ["reason_code"],
      "properties": {
        "reason_code": { "$ref": "common.schema.json#/$defs/code" },
        "quantity": { "$ref": "common.schema.json#/$defs/quantity" },
        "share": { "type": "number", "exclusiveMinimum": 0, "maximum": 1 } },
      "oneOf": [{ "required": ["quantity"] }, { "required": ["share"] }] } },
    "measurement_quality": { "type": "object", "additionalProperties": false,
      "required": ["flag", "weigher_fault"], "properties": {
        "flag": { "enum": ["GOOD", "QUESTIONABLE", "SUBSTITUTED", "BAD"] },
        "weigher_fault": { "type": "boolean" },
        "note": { "type": "string", "maxLength": 500 } } },
    "pi_source": { "$ref": "common.schema.json#/$defs/pi_source" }
  },
  "if": { "properties": { "cadence": { "const": "shift" } } },
  "then": { "required": ["shift_name"] },
  "else": { "not": { "required": ["shift_name"] } }
}
```

**Sample 1: Day shift, 3 Nov, first report** (06:00–18:00 Tehran; gear-pump stop of 25 min × 28/60 t/min = 11.7 t, plus 2.9 t of speed loss). The id ends in `SHIFT-DAY`, so it cannot be confused with a `DAILY` message.

```json
{
  "schema_version": "1.0", "message_type": "pla_declared",
  "event_id": "MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY", "event_revision": 1,
  "published_at": "2026-11-03T14:42:10Z", "unit_code": "Extruder1",
  "production_date": "2026-11-03", "cadence": "shift", "shift_name": "Day",
  "period_start": "2026-11-03T02:30:00Z", "period_end": "2026-11-03T14:30:00Z",
  "product_code": "HD5502",
  "planned": { "value": 336.0, "uom": "t" },
  "actual_good": { "value": 321.4, "uom": "t" },
  "shortfall": { "value": 14.6, "uom": "t" },
  "status": "DETECTED",
  "reasons": [
    { "reason_code": "MECH-VIBRATION", "quantity": { "value": 11.7, "uom": "t" } },
    { "reason_code": "SPEED-LOSS", "quantity": { "value": 2.9, "uom": "t" } }
  ],
  "measurement_quality": { "flag": "GOOD", "weigher_fault": false },
  "pi_source": {
    "data_archive": "PIDA-MARUN", "af_server": "PIAF-MARUN", "af_database": "HDPE",
    "element_path": "\\\\PIAF-MARUN\\HDPE\\Marun\\Polymer\\Line1\\Extruder1",
    "event_frame_template": "PLA Shift Declaration",
    "event_frame_id": "3b9f6c2e-8d41-4f0a-9c7e-5a2d1e60b4f3",
    "points": ["MRN.HDPE.EXT1.FQ1001.TOT", "MRN.HDPE.EXT1.PLAN.SHIFT"]
  }
}
```

**Sample 2: whole day 4 Nov, weigher faulty** (06:00 4 Nov → 06:00 5 Nov Tehran). The reason split is given as shares: 0.5 × 54 t for the POLY1 stop, 0.35 × 54 t for a screen change, and the remaining 0.15 uncoded. If Extruder1 is on shift cadence on 4 Nov, Traverse Forge flags `declared_grain_mismatch` and offers "Account this day per day" (decision 16).

```json
{
  "schema_version": "1.0", "message_type": "pla_declared",
  "event_id": "MRN-HDPE-EXT1-PLA-20261104-DAILY", "event_revision": 1,
  "published_at": "2026-11-05T03:20:00Z", "unit_code": "Extruder1",
  "production_date": "2026-11-04", "cadence": "day",
  "period_start": "2026-11-04T02:30:00Z", "period_end": "2026-11-05T02:30:00Z",
  "product_code": "HD5502",
  "planned": { "value": 672.0, "uom": "t" },
  "actual_good": { "value": 618.0, "uom": "t" },
  "shortfall": { "value": 54.0, "uom": "t" },
  "status": "DETECTED",
  "reasons": [{ "reason_code": "FEED-STARVED", "share": 0.5 }, { "reason_code": "PROC-SCREEN", "share": 0.35 }],
  "measurement_quality": { "flag": "SUBSTITUTED", "weigher_fault": true,
    "note": "WIT-1001 pellet belt weigher failed 07:10 Tehran; actual = bagged t (MRN.HDPE.BAG1.FQ4001.TOT) + silo inventory change (MRN.HDPE.BAG1.WI4101.PV)" },
  "pi_source": { "data_archive": "PIDA-MARUN", "event_frame_template": "PLA Day Declaration",
    "event_frame_id": "c04e7a19-2b6d-4e85-a3f0-9d1b58e2c7a6",
    "points": ["MRN.HDPE.BAG1.FQ4001.TOT", "MRN.HDPE.BAG1.WI4101.PV", "MRN.HDPE.EXT1.PLAN.DAY"] }
}
```

**Sample 3: Day shift, 3 Nov, revision 2 (corrected and confirmed).** Late totaliser values arrived from the PI interface buffer. The full message is sent again, never a delta. Had revision 1 already been `CONFIRMED`, revision 2 would carry `CORRECTED`.

```json
{
  "schema_version": "1.0", "message_type": "pla_declared",
  "event_id": "MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY", "event_revision": 2,
  "published_at": "2026-11-04T07:15:00Z", "unit_code": "Extruder1",
  "production_date": "2026-11-03", "cadence": "shift", "shift_name": "Day",
  "period_start": "2026-11-03T02:30:00Z", "period_end": "2026-11-03T14:30:00Z",
  "product_code": "HD5502",
  "planned": { "value": 336.0, "uom": "t" },
  "actual_good": { "value": 323.2, "uom": "t" },
  "shortfall": { "value": 12.8, "uom": "t" },
  "status": "CONFIRMED",
  "reasons": [
    { "reason_code": "MECH-VIBRATION", "quantity": { "value": 11.7, "uom": "t" } },
    { "reason_code": "SPEED-LOSS", "quantity": { "value": 1.1, "uom": "t" } }
  ],
  "measurement_quality": { "flag": "GOOD", "weigher_fault": false,
    "note": "FQ1001 values 15:40-16:05 Tehran back-filled from the interface buffer" }
}
```

### 3.2 `downtime_stop`: one stop

**Purpose.** One stop of a unit (optionally of one piece of equipment), opened, closed and corrected through revisions. AF analytics usually open the frame from the unit run state.

| Field | Type | Req | Rule |
|---|---|---|---|
| envelope | — | ✓ | §2. `production_date` is the day that contains `start_time`; Traverse Forge recomputes it and flags a difference |
| `status` | `OPEN` \| `CLOSED` \| `CANCELLED` | ✓ | `OPEN` has no end; `CLOSED` has an end; `CANCELLED` means the event frame was deleted in PI (false stop) |
| `start_time` | instant | ✓ | The PI event frame start |
| `end_time` | instant \| null | opt | Absent or null means the stop is ongoing |
| `equipment_code` | code | opt | Traverse Forge asset code under the unit: `POLY1-R1`, `POLY1-R2`, `POLY1-CMP`, `DRY1-CF`, `DRY1-DRYER`, `EXT1-Main`, `EXT1-GP`, `EXT1-SC`, `Pelletizer1`, `BAG1-SILO`, `BAG1-BAG` |
| `reason_code` | code | opt | Traverse Forge leaf reason code, e.g. `MECH-VIBRATION`, `PROC-SCREEN`, `UTIL-POWER`. If absent or unknown, the stop is uncoded |
| `schedule_class` | `planned` \| `unplanned` \| `external` | opt | Used while the stop is uncoded; once a reason is coded, the reason's default wins |
| `impact` | `full_stop` \| `partial` | opt | `partial` = the unit keeps running at a reduced rate |
| `capacity_loss_fraction` | number (0, 1] | with `partial` | The share of capacity lost |
| `description` | string ≤ 500 | opt | Free text, e.g. the DCS first-out |
| `pi_source` | object | opt | §2.3 |

**Lifecycle.** Every message carries the full current state of the stop.

| PI event | `event_revision` | `status` | `end_time` |
|---|---|---|---|
| Event frame opens (run state → STOP) | 1 | `OPEN` | absent |
| Event frame closes | 2 | `CLOSED` | set |
| Any later change (end, reason, equipment, text) | 3, 4 … | `CLOSED` | set (may move earlier) |
| Event frame deleted | n + 1 | `CANCELLED` | as last sent |

A reason in the message codes the stop only while nobody has coded it. Once a person has coded the stop, a different source reason raises the review item "Source now reports a different reason", and the person's code is kept.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.traverse-forge.local/mqtt/1.0/downtime_stop.schema.json",
  "type": "object", "additionalProperties": false,
  "required": ["schema_version", "message_type", "event_id", "event_revision", "published_at", "unit_code",
    "production_date", "status", "start_time"],
  "properties": {
    "schema_version": { "$ref": "common.schema.json#/$defs/schema_version" },
    "message_type": { "const": "downtime_stop" },
    "event_id": { "$ref": "common.schema.json#/$defs/event_id" },
    "event_revision": { "$ref": "common.schema.json#/$defs/revision" },
    "published_at": { "$ref": "common.schema.json#/$defs/instant" },
    "unit_code": { "$ref": "common.schema.json#/$defs/code" },
    "production_date": { "$ref": "common.schema.json#/$defs/date" },
    "status": { "enum": ["OPEN", "CLOSED", "CANCELLED"] },
    "start_time": { "$ref": "common.schema.json#/$defs/instant" },
    "end_time": { "anyOf": [{ "$ref": "common.schema.json#/$defs/instant" }, { "type": "null" }] },
    "equipment_code": { "$ref": "common.schema.json#/$defs/code" },
    "reason_code": { "$ref": "common.schema.json#/$defs/code" },
    "schedule_class": { "enum": ["planned", "unplanned", "external"] },
    "impact": { "enum": ["full_stop", "partial"] },
    "capacity_loss_fraction": { "type": "number", "exclusiveMinimum": 0, "maximum": 1 },
    "description": { "type": "string", "maxLength": 500 },
    "pi_source": { "$ref": "common.schema.json#/$defs/pi_source" }
  },
  "allOf": [
    { "if": { "properties": { "status": { "const": "OPEN" } } },
      "then": { "properties": { "end_time": { "type": "null" } } } },
    { "if": { "properties": { "status": { "const": "CLOSED" } } },
      "then": { "required": ["end_time"], "properties": { "end_time": { "type": "string" } } } },
    { "if": { "required": ["capacity_loss_fraction"] },
      "then": { "required": ["impact"], "properties": { "impact": { "const": "partial" } } } }
  ]
}
```

**Sample 4: gear-pump stop opens** (15:35:03 Tehran, 3 Nov)

```json
{
  "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "MRN-HDPE-EXT1-DT-20261103T1205Z", "event_revision": 1,
  "published_at": "2026-11-03T12:05:21Z", "unit_code": "Extruder1", "production_date": "2026-11-03",
  "status": "OPEN", "start_time": "2026-11-03T12:05:03Z",
  "equipment_code": "EXT1-GP", "reason_code": "MECH-VIBRATION",
  "schedule_class": "unplanned", "impact": "full_stop",
  "description": "Melt gear pump trip, first-out VSHH-1012 high vibration",
  "pi_source": {
    "data_archive": "PIDA-MARUN", "af_server": "PIAF-MARUN", "af_database": "HDPE",
    "element_path": "\\\\PIAF-MARUN\\HDPE\\Marun\\Polymer\\Line1\\Extruder1\\Melt Gear Pump",
    "event_frame_template": "Downtime",
    "event_frame_id": "a71c0d52-4e9b-4c3a-8f16-2b7e93d0c58a",
    "points": ["MRN.HDPE.EXT1.YS1001.ST", "MRN.HDPE.EXT1.VSHH1012.ST"]
  }
}
```

**Sample 5: the same stop closes** (revision 2; the analysis closed the frame after its 2-minute stability window)

```json
{
  "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "MRN-HDPE-EXT1-DT-20261103T1205Z", "event_revision": 2,
  "published_at": "2026-11-03T12:32:20Z", "unit_code": "Extruder1", "production_date": "2026-11-03",
  "status": "CLOSED", "start_time": "2026-11-03T12:05:03Z", "end_time": "2026-11-03T12:32:03Z",
  "equipment_code": "EXT1-GP", "reason_code": "MECH-VIBRATION",
  "schedule_class": "unplanned", "impact": "full_stop",
  "description": "Melt gear pump trip, first-out VSHH-1012 high vibration"
}
```

**Sample 6: end time corrected earlier** (revision 3). The supervisor's review removed the 2-minute stability window, so the stop lasts 25 min. Traverse Forge applies a later end that moves earlier, because the revision is higher (R3).

```json
{
  "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "MRN-HDPE-EXT1-DT-20261103T1205Z", "event_revision": 3,
  "published_at": "2026-11-03T18:55:00Z", "unit_code": "Extruder1", "production_date": "2026-11-03",
  "status": "CLOSED", "start_time": "2026-11-03T12:05:03Z", "end_time": "2026-11-03T12:30:03Z",
  "equipment_code": "EXT1-GP", "reason_code": "MECH-VIBRATION",
  "schedule_class": "unplanned", "impact": "full_stop",
  "description": "Melt gear pump trip, first-out VSHH-1012 high vibration; restart 16:00:03 Tehran per shift log"
}
```

**Sample 7: unknown reason, ongoing, no equipment** (POLY1, 09:20:12 Tehran, 4 Nov). Traverse Forge shows an ongoing, uncoded stop on POLY1. A `reason_code` that is not in the library (e.g. `PROC-KILL`) gives the same result plus an `unknown_code` review item.

```json
{
  "schema_version": "1.0", "message_type": "downtime_stop",
  "event_id": "MRN-HDPE-POLY1-DT-20261104T0550Z", "event_revision": 1,
  "published_at": "2026-11-04T05:50:40Z", "unit_code": "POLY1", "production_date": "2026-11-04",
  "status": "OPEN", "start_time": "2026-11-04T05:50:12Z",
  "description": "Reactor production rate below 2 t/h; cause not yet classified by AF analysis"
}
```

### 3.3 `measurement`: tag samples per unit

**Purpose.** Samples of the PI points Traverse Forge needs:
- measured actuals and the cross-check of the declared actual (from the totaliser);
- slowdowns (from the rate);
- automatic stop detection, and the check of downtime messages against the run state (decision 12).

**Points per unit.** The tag numbers below are illustrative until the data engineering team confirms the real ones (open point 1).

| Unit | Throughput totaliser (t) | Rate (t/h) | Run state (digital set `RUNSTOP`: STOP = 0, RUN = 1) | Need |
|---|---|---|---|---|
| Extruder1 | `MRN.HDPE.EXT1.FQ1001.TOT` | `MRN.HDPE.EXT1.FI1001.PV` | `MRN.HDPE.EXT1.YS1001.ST` | required |
| POLY1 | `MRN.HDPE.POLY1.FQ2001.TOT` | `MRN.HDPE.POLY1.FI2001.PV` | `MRN.HDPE.POLY1.YS2001.ST` | required |
| DRY1 | `MRN.HDPE.DRY1.FQ3001.TOT` | `MRN.HDPE.DRY1.FI3001.PV` | `MRN.HDPE.DRY1.YS3001.ST` | required |
| BAG1 | `MRN.HDPE.BAG1.FQ4001.TOT` | `MRN.HDPE.BAG1.FI4001.PV` | `MRN.HDPE.BAG1.YS4001.ST` | when available (BAG1 has no signal today) |
| DRY1 → Extruder1 powder buffer | — | — | — | optional: silo level `MRN.HDPE.DRY1.LI2101.PV` (% or t), if a buffer exists (open point 6); used to decide whether an upstream stop starves Extruder1 |

**Publishing rules:**
- Send the PI archive values as recorded. Do not interpolate, average or resample.
- Every run-state change must be sent.
- The gateway never resets a totaliser. If PI resets it or it rolls over, the data engineering team states the rule.
- Each batch holds one unit's samples, at most 500, in timestamp order.
- The same sample may be resent.
- Digital states are sent as the state name. A PI system state (`I/O Timeout`, `Bad Input`, `Comm Fail`, `Shutdown`, `No Data`) is sent as `value: null` with `system_state` and `quality.good: false`.

| Field | Type | Req | Rule |
|---|---|---|---|
| envelope | — | ✓ | §2. `event_id` is the batch id, and `event_revision` is always 1 |
| `samples[].point` | string | ✓ | The PI point name |
| `samples[].value` | number \| string \| null | ✓ | A number, a digital state name, or null with `system_state` |
| `samples[].uom` | string \| null | ✓ | The PI engineering unit (`t`, `t/h`); null for digital points |
| `samples[].timestamp` | instant | ✓ | The PI timestamp, in UTC |
| `samples[].quality` | object | ✓ | PI value flags. `good` is required; `questionable`, `substituted` and `annotated` are optional |
| `samples[].system_state` | string | when `value` is null | The PI system digital state name |

Quality is mapped the way the PI connector maps it: `good: false` → bad; `questionable` → uncertain; otherwise good, with `substituted` and `annotated` kept as flags.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.traverse-forge.local/mqtt/1.0/measurement.schema.json",
  "type": "object", "additionalProperties": false,
  "required": ["schema_version", "message_type", "event_id", "event_revision", "published_at", "unit_code", "samples"],
  "properties": {
    "schema_version": { "$ref": "common.schema.json#/$defs/schema_version" },
    "message_type": { "const": "measurement" },
    "event_id": { "$ref": "common.schema.json#/$defs/event_id" },
    "event_revision": { "const": 1 },
    "published_at": { "$ref": "common.schema.json#/$defs/instant" },
    "unit_code": { "$ref": "common.schema.json#/$defs/code" },
    "samples": { "type": "array", "minItems": 1, "maxItems": 500, "items": {
      "type": "object", "additionalProperties": false,
      "required": ["point", "value", "uom", "timestamp", "quality"],
      "properties": {
        "point": { "type": "string", "pattern": "^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$" },
        "value": { "type": ["number", "string", "null"], "maxLength": 64 },
        "uom": { "anyOf": [{ "$ref": "common.schema.json#/$defs/uom" }, { "type": "null" }] },
        "timestamp": { "$ref": "common.schema.json#/$defs/instant" },
        "quality": { "type": "object", "additionalProperties": false, "required": ["good"],
          "properties": { "good": { "type": "boolean" }, "questionable": { "type": "boolean" },
            "substituted": { "type": "boolean" }, "annotated": { "type": "boolean" } } },
        "system_state": { "type": "string", "maxLength": 64 } },
      "if": { "properties": { "value": { "type": "null" } } },
      "then": { "required": ["system_state"] } } }
  }
}
```

**Sample 8: Extruder1 batch covering the gear-pump trip**

```json
{
  "schema_version": "1.0",
  "message_type": "measurement",
  "event_id": "MRN-HDPE-EXT1-MEAS-20261103T120600Z",
  "event_revision": 1,
  "published_at": "2026-11-03T12:06:02Z",
  "unit_code": "Extruder1",
  "samples": [
    { "point": "MRN.HDPE.EXT1.FI1001.PV", "value": 27.84, "uom": "t/h", "timestamp": "2026-11-03T12:04:58.250Z", "quality": { "good": true } },
    { "point": "MRN.HDPE.EXT1.FQ1001.TOT", "value": 182734.62, "uom": "t", "timestamp": "2026-11-03T12:05:00Z", "quality": { "good": true } },
    { "point": "MRN.HDPE.EXT1.YS1001.ST", "value": "STOP", "uom": null, "timestamp": "2026-11-03T12:05:03Z", "quality": { "good": true } },
    { "point": "MRN.HDPE.EXT1.FI1001.PV", "value": 0.0, "uom": "t/h", "timestamp": "2026-11-03T12:05:31Z", "quality": { "good": true } },
    { "point": "MRN.HDPE.EXT1.FQ1001.TOT", "value": 182734.65, "uom": "t", "timestamp": "2026-11-03T12:06:00Z", "quality": { "good": true } }
  ]
}
```

**Sample 9: DRY1 batch with a PI system state and a substituted value**

```json
{
  "schema_version": "1.0",
  "message_type": "measurement",
  "event_id": "MRN-HDPE-DRY1-MEAS-20261104T081300Z",
  "event_revision": 1,
  "published_at": "2026-11-04T08:13:01Z",
  "unit_code": "DRY1",
  "samples": [
    { "point": "MRN.HDPE.DRY1.FI3001.PV", "value": null, "uom": "t/h", "timestamp": "2026-11-04T08:12:12Z", "quality": { "good": false }, "system_state": "I/O Timeout" },
    { "point": "MRN.HDPE.DRY1.FQ3001.TOT", "value": 96211.40, "uom": "t", "timestamp": "2026-11-04T08:13:00Z", "quality": { "good": true, "questionable": true, "substituted": true } },
    { "point": "MRN.HDPE.DRY1.YS3001.ST", "value": "RUN", "uom": null, "timestamp": "2026-11-04T08:13:00Z", "quality": { "good": true } }
  ]
}
```

### 3.4 `gateway_status`: online, offline and heartbeat

**Purpose.** Shows whether the gateway, and its link to PI, is alive. It never becomes a stop. The message is published retained:
- `ONLINE` on every connect and then every `heartbeat_interval_s` seconds;
- `ONLINE` again with `pi_connected: false` when PI is lost;
- `OFFLINE` on a clean shutdown;
- `OFFLINE` as the Last Will (registered at connect, so its `published_at` is the connect time).

Traverse Forge marks the feed offline:
- on `OFFLINE`, taking the time it received the message;
- or when no heartbeat arrives for 3 × `heartbeat_interval_s`.

It never closes open stops because the gateway is offline.

| Field | Type | Req | Rule |
|---|---|---|---|
| `schema_version`, `message_type`, `published_at` | — | ✓ | §2 |
| `gateway_id` | string | ✓ | The gateway client id, e.g. `mrn-hdpe-pi2mqtt-gw01` |
| `boot_id` | string ≤ 64 | ✓ | Changes on every gateway process start (start instant or UUID) |
| `state` | `ONLINE` \| `OFFLINE` | ✓ | |
| `heartbeat_interval_s` | integer 10–300 | ✓ | 60 recommended |
| `pi_connected` | boolean | opt | Whether the gateway can read PI (Data Archive and AF) |
| `buffered_messages` | integer 0 – 2 147 483 647 | opt | Messages waiting in the gateway's store-and-forward buffer |

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://schemas.traverse-forge.local/mqtt/1.0/gateway_status.schema.json",
  "type": "object", "additionalProperties": false,
  "required": ["schema_version", "message_type", "gateway_id", "boot_id", "state", "published_at", "heartbeat_interval_s"],
  "properties": {
    "schema_version": { "$ref": "common.schema.json#/$defs/schema_version" },
    "message_type": { "const": "gateway_status" },
    "gateway_id": { "type": "string", "pattern": "^[a-z0-9][a-z0-9_-]{0,63}$" },
    "boot_id": { "type": "string", "minLength": 1, "maxLength": 64 },
    "state": { "enum": ["ONLINE", "OFFLINE"] },
    "published_at": { "$ref": "common.schema.json#/$defs/instant" },
    "heartbeat_interval_s": { "type": "integer", "minimum": 10, "maximum": 300 },
    "pi_connected": { "type": "boolean" },
    "buffered_messages": { "type": "integer", "minimum": 0, "maximum": 2147483647 }
  }
}
```

**Sample 10: heartbeat**

```json
{ "schema_version": "1.0", "message_type": "gateway_status", "gateway_id": "mrn-hdpe-pi2mqtt-gw01",
  "boot_id": "20261101T043512Z", "state": "ONLINE", "published_at": "2026-11-03T12:06:00Z",
  "heartbeat_interval_s": 60, "pi_connected": true, "buffered_messages": 0 }
```

**Sample 11: Last Will, registered at connect on 1 Nov** (the broker publishes it when the gateway drops)

```json
{ "schema_version": "1.0", "message_type": "gateway_status", "gateway_id": "mrn-hdpe-pi2mqtt-gw01",
  "boot_id": "20261101T043512Z", "state": "OFFLINE", "published_at": "2026-11-01T04:35:12Z",
  "heartbeat_interval_s": 60 }
```

---

## 4. Validation and rejection in Traverse Forge

### 4.1 Quarantined: nothing is created or changed

Each item appears in Connectivity → Quarantine with the failing field's JSON path. The fix is to correct the message at the source and resend it, or to bind the code and replay the message within 30 days.

| Condition | Code |
|---|---|
| Not JSON, a root that is not an object, or larger than 64 KiB | `not_json` / `too_large` |
| `schema_version` not supported | `unsupported_version` |
| The topic matches no message type, or `message_type` / `unit_code` differ from the topic | `topic_shape` |
| JSON Schema failure: a missing field, a wrong type, an unknown field, a time with no offset, `+0330` or epoch, a PLA boundary at `:59`, the 9999 sentinel, `OPEN` with an end or `CLOSED` without one | `schema_invalid` |
| A date or instant that does not exist (`2026-11-31`); end ≤ start | `schema_invalid` |
| `production_date` more than 1 day from the plant-local date of the start | `schema_invalid` |
| `planned` or `actual_good` negative; `planned`, `actual_good` and `shortfall` in different units of measure | `schema_invalid` |
| `event_id` without the connection prefix `MRN-HDPE-` | `identity_mismatch` |
| A PLA window that ends after `published_at` (a forecast) | `schema_invalid` |
| Any instant more than 300 s ahead of the receive time | `future_timestamp` |
| `published_at` older than 30 days at receipt (status exempt) | `stale_timestamp`: resend as a new revision |
| Unknown `unit_code` (after aliases) | `unknown_unit`: bind the code to a unit, then replay |
| The same `event_id` and `event_revision` with different content | `order_conflict` |

### 4.2 Flagged: the event or sample is stored, and a review item or alert is raised

| Condition | Flag / effect |
|---|---|
| \|planned − actual_good − shortfall\| > the plant tolerance | `declared_identity_mismatch` |
| `cadence` differs from the unit's cadence on that date | `declared_grain_mismatch`, with the action "Account this day per day" (two people); the cadence is never switched automatically (decision 16) |
| `shift_name` is not a shift in the calendar version in force | `declared_unknown_shift` |
| The window differs from the Traverse Forge period for unit + date (+ shift) | `declared_date_window_mismatch` (the message is still matched by date and shift) |
| A downtime `production_date` differs from Traverse Forge's date for `start_time` | `production_date_mismatch`; Traverse Forge's date is used |
| `weigher_fault: true` or `flag` ≠ `GOOD` | `declared_actual_estimated` on the period |
| A unit of measure that differs from the unit's profile unit (HDPE-TRAIN: `t`) | `uom_mismatch`; the figures are held out of accounting and never converted (decision 28) |
| Negative `shortfall` | Stored; no declared loss is booked (recovery is never a negative loss) |
| `reasons` mixing quantity and share, or Σ above the shortfall (or Σ share > 1) | `reason_split_invalid`; the split is not applied and the event stays uncoded |
| Unknown `reason_code`, `equipment_code` or `product_code` | §4.5 |
| `DETECTED` with no `CONFIRMED` after the plant's confirmation window | Feed alert; the period cannot be approved |
| A change to a period that is already approved | Restatement proposal; approved figures never change silently (decision 3) |
| An expected PLA message missing after the window end plus the plant's window | Feed alert "no PLA for Extruder1, 3 Nov Night shift" (task 3.7) |
| A measurement sample older than 7 days at receipt | Stored with the flag `stale`; late-data recompute proposal (task 5.13) |
| A sample with bad quality or a system state | Stored; excluded from measured actuals and stop detection |

### 4.3 Idempotency and ordering

- **Identity** is the connection plus `event_id`. Two sites never collide, even if their ids repeat.
- **Revision first:**
  - a revision higher than the stored one is applied;
  - an equal revision with the same content is a duplicate (QoS 1 redelivery), ignored and counted;
  - an equal revision with different content is `order_conflict`;
  - a lower revision is ignored and counted as `out_of_order`.
  - Arrival order and `published_at` never override the revision. Gaps (1 → 3) are fine.
- **Content** means every field except `published_at`. A resend after a gateway restart therefore stays a duplicate.
- **Full state:** each message is the whole truth for the event, never a delta. A field missing from a newer revision is cleared. The one exception is people's coding: a source never overwrites it.
- **Open stops on restart:** the gateway re-publishes every open stop at its current revision. Traverse Forge confirms that nothing was missed and changes nothing.
- **Measurements:** a sample's identity is point + timestamp. An identical sample is ignored. A different value for the same identity replaces the earlier one and is counted (a PI archive edit).
- **Status:** the latest `published_at` per `gateway_id` wins. An `OFFLINE` Last Will takes the time it was received.

### 4.4 Time rules

| Rule | Limit | Applies to |
|---|---|---|
| Offset required (`Z` or `±HH:MM`) | always | every instant |
| Future skew against the receive time | 300 s | every instant |
| Age of `published_at` | 30 days | PLA, downtime, measurement |
| Age of the window or stop | none: a correction of any age is applied; an approved period gets a proposal | PLA, downtime |
| Age of a sample | > 7 days → flagged `stale` (intake default; separate from the 30-day retention) | measurement |
| `production_date` against the start | ± 1 day | PLA, downtime |
| PLA window end | ≤ `published_at` | PLA |

### 4.5 Unknown codes

There is one alias table per connection, used only where gateway codes differ from Traverse Forge codes (task 3.4). Matching ignores case.

| Field | Matched against | When unknown |
|---|---|---|
| `unit_code` | `units.code` (`POLY1`, `DRY1`, `Extruder1`, `BAG1`) | Quarantine `unknown_unit`; bind, then replay |
| `equipment_code` | `assets.code` under the unit | Stop created on the unit with no equipment; review item `unknown_equipment` |
| `reason_code` (stop or split) | Leaf reason code in force at the start | Uncoded; review item `unknown_code` |
| `shift_name` | Calendar shift names (`Day`, `Night`) | `declared_unknown_shift` |
| `product_code` | `products.code` (`HD5502`) | Review item `unknown_product`; the product is taken from grade-change events, then the plan, then the unit default (decision 21) |
| `samples[].point` | Signal source id (= PI point name) | Sample counted as an unmapped point and listed in Connectivity for binding; no stop detection |

### 4.6 Retention: raw messages 30 days

- Traverse Forge keeps raw MQTT messages for 30 days, for replay and audit (owner, decision 27). It keeps parsed events and their revision history permanently.
- **A correction older than 30 days must still be resent as a new revision:** a full message with a higher `event_revision` than the last one sent. Never rely on Traverse Forge holding an earlier raw message.
- Traverse Forge compares a new message against the revision and content stored on the event. Conflict detection and ordering therefore still work after the raw message has been pruned.
- The broker session holds messages for 24 h of Traverse Forge downtime. For a longer outage, the gateway must republish from PI: open stops, and PLA messages at their current revisions.

---

## 5. Mapping: payload → Traverse Forge

| Payload field | Traverse Forge field / entity |
|---|---|
| topic `site` / `plant` | The connection and its plant (tenant HDPE-TRAIN); checked, never read from the payload |
| `event_id` | `production_events.event_id` (`pla:` / `downtime:` + id, scoped by connection, task 3.5) |
| `event_revision` | Source revision in `event_revisions`; `production_events.current_source_revision` |
| `published_at` | Raw message record (`raw_observations`); delivery-lag metric |
| `unit_code` | `production_events.unit_id` via `units.code` |
| `production_date` | `production_events.production_date`: written by the gateway handler; trigger `trg_production_events_day` (task 4.1) |
| `cadence` | Checked against `unit_period_grains`; a mismatch is the review item `declared_grain_mismatch` (tasks 4.2, 4.7) |
| `shift_name` | `production_events.shift_name`: written by the gateway handler; trigger `trg_production_events_day` (task 4.1) → calendar shift instance |
| `period_start` / `period_end` | `production_events.start_time` / `end_time`; the period in `production_periods` is matched by unit + date (+ shift) |
| `product_code` | `products.id` → the period's product slice (`period_product_slices`, decision 21) |
| `planned`, `actual_good`, `shortfall` | `production_events.declared_figures` (`planned`, `actual`, `shortfall`, `uom`); `quantity` / `quantity_uom` = shortfall |
| `status` (PLA) | `declared_figures.sourceStatus` → reported / confirmed / revised; `CANCELLED` → `production_events.retracted_at` |
| `reasons` | Coding prefill in `event_coding` / `reason_weights`; later edits by people in `user_overrides` (decision 15) |
| `measurement_quality` | `declared_figures.measurementQuality` → period data-quality flag |
| `pi_source` | `declared_figures.piSource` (PLA); stored with the source revision (downtime) |
| `status` (downtime) | `OPEN` → `end_time` null (ongoing); `CLOSED` → `end_time`; `CANCELLED` → `retracted_at` |
| `start_time` / `end_time` | `production_events.start_time` / `end_time`; `duration_seconds` computed |
| `equipment_code` | `production_events.asset_id` via `assets.code` |
| `reason_code` | `production_events.reason_code_id` via `reason_codes.code`; `coding_state` |
| `schedule_class` | `production_events.schedule_class` while the stop is uncoded |
| `impact`, `capacity_loss_fraction` | `production_events.impact_mode`, `impact_fraction` |
| `description` | `production_events.description` |
| `samples[].point` | `signals` (source stream id = PI point name) |
| `samples[]` `value` / `system_state`, `timestamp`, `quality` | `measurement_samples` `value` / `state_name`, `observed_at`, `quality` + `quality_flags` |
| `samples[].uom` | Checked against the signal's unit of measure (`uom_mismatch` when it differs) |
| `gateway_status` | `connection_health`: online / offline, last heartbeat, `pi_connected`, buffer depth |

---

## 6. Open points for the data engineering team

**Resolved (owner, F8): day boundary.** Marun's production day starts at 06:00 Tehran and has two 12-hour shifts: `Day` 06:00–18:00 and `Night` 18:00–06:00 (§2.1). This replaces today's 00:00 cut.

| # | Question | Proposed answer |
|---|---|---|
| 1 | **Real PI names.** The real point names and AF element paths per unit; the digital set name for run state; totaliser reset and rollover rules; BAG1 signals and BAG1 stops (recorded by hand today) | The data engineering team sends a point list (point, engineering unit, digital set, reset rule) to replace the table in §3.3 |
| 2 | **Confirmation.** Who sets `CONFIRMED` in PI (AF event-frame acknowledgement by the shift supervisor?) and by when after the shift end; can event-frame deletion produce `CANCELLED`? | Acknowledgement within 2 h of the window end; deletion → `CANCELLED` |
| 3 | **Grade change inside a window.** One `product_code` per message | Send the grade that ran longer; Traverse Forge splits by grade-change events (decision 21). Say if PI can do better |
| 4 | **Reason split.** Can the AF analysis produce `reasons`, by quantity or by share? Are the codes Traverse Forge leaf codes or names from a PI digital set? | Quantity in t, Traverse Forge leaf codes; any differing codes go in the alias table |
| 5 | **Gateway buffering.** Store-and-forward depth, replay order after a broker outage, MQTT 5 support (Will Delay, session expiry), NTP source and measured drift | Buffer ≥ 7 days, oldest first, `published_at` set when the message is built, MQTT 5, drift < 1 s |
| 6 | **Powder buffer DRY1 → Extruder1.** Is there a powder silo or buffer between DRY1 and Extruder1? | If yes, publish its level as a measurement point (e.g. `MRN.HDPE.DRY1.LI2101.PV`, % or t) and give its usable capacity. Traverse Forge uses it to decide whether an upstream stop starves Extruder1 |
