# MQTT messages for Traverse Forge

For the OT team, Marun HDPE line. Draft of 11 Dec 2026.

Please publish **two kinds of message**, exactly as shown here. **Agree a start date with us first:** the version of Traverse Forge running today does not accept this format yet.

| Message | Topic | Send it when |
|---|---|---|
| Downtime | `proact/marun/hdpe/downtime` | A stop starts, ends or is corrected |
| Production loss (PLA) | `proact/marun/hdpe/pla` | A shift ends, and again when its figures are confirmed or corrected |

## Rules for both messages

1. One JSON object per message, UTF-8, at most 64 KiB. **QoS 1, retain off.**
2. Times have a time zone: `2026-12-11T05:42:00Z` or `2026-12-11T09:12:00+03:30`. Keep the gateway clock synchronised (NTP).
3. `event_id` identifies one stop or one shift's loss. It is unique, never reused and never changed.
4. `event_revision` starts at 1. **Every change to the same event uses a higher number.**
5. Every message carries **all** the current values, not only what changed. An optional field you leave out is treated as empty.
6. To withdraw an event, send it again with a higher revision and status `CANCELLED`. A cancelled event cannot be reopened; use a new `event_id`.
7. If the broker is unreachable, keep your messages and send them oldest first when it returns. Traverse Forge can miss up to 24 hours without losing any.

Extra fields are ignored.

---

## 1. Downtime

When the stop starts:

```json
{
  "event_id": "HDPE-EXT1-DT-20261211-001",
  "event_revision": 1,
  "status": "OPEN",
  "unit_code": "Extruder1",
  "start_time": "2026-12-11T05:42:00Z",
  "equipment_code": "EXT1-GP",
  "reason_code": "MECH-VIBRATION",
  "description": "Melt gear pump trip"
}
```

When it ends (same `event_id`, next revision):

```json
{
  "event_id": "HDPE-EXT1-DT-20261211-001",
  "event_revision": 2,
  "status": "CLOSED",
  "unit_code": "Extruder1",
  "start_time": "2026-12-11T05:42:00Z",
  "end_time": "2026-12-11T06:17:00Z",
  "equipment_code": "EXT1-GP",
  "reason_code": "MECH-VIBRATION",
  "description": "Melt gear pump trip"
}
```

A stop that has already ended can be sent once, as `CLOSED` with revision 1.

| Field | Type | Required | Meaning |
|---|---|---|---|
| `event_id` | text, up to 96 characters | yes | Identifies the stop |
| `event_revision` | whole number from 1 | yes | Higher = newer |
| `status` | `OPEN`, `CLOSED`, `CANCELLED` | yes | `OPEN` = still stopped |
| `unit_code` | text | yes | Unit, from the code list below |
| `start_time` | time | yes | When the stop began |
| `end_time` | time | if `CLOSED` | When it ended. Leave it out while `OPEN` |
| `equipment_code` | text | no | Equipment, from the code list |
| `reason_code` | text | no | Reason, from the code list. Leave it out if not known |
| `capacity_loss_fraction` | number above 0, up to 1 | no | Only for a slowdown: 0.3 = running 30 % below normal. Leave it out for a full stop |
| `description` | text, up to 500 characters | no | Free text |

---

## 2. Production loss (PLA)

One message per shift, for Extruder1. Example: the Day shift of 11 December.

```json
{
  "event_id": "HDPE-EXT1-PLA-20261211-DAY-SHIFT",
  "event_revision": 1,
  "status": "DETECTED",
  "unit_code": "Extruder1",
  "production_date": "2026-12-11",
  "shift_name": "Day",
  "period_start": "2026-12-11T02:30:00Z",
  "period_end": "2026-12-11T14:30:00Z",
  "product_code": "HD5502",
  "planned_t": 336.0,
  "actual_good_t": 321.4,
  "shortfall_t": 14.6,
  "reasons": [
    { "reason_code": "MECH-VIBRATION", "quantity_t": 11.7 },
    { "reason_code": "SPEED-LOSS", "quantity_t": 2.9 }
  ]
}
```

When the figures are confirmed, send the same message with `"event_revision": 2` and `"status": "CONFIRMED"`. **A period cannot be approved until its figures are confirmed.** If the figures are already final, send `CONFIRMED` straight away.

| Field | Type | Required | Meaning |
|---|---|---|---|
| `event_id` | text, up to 96 characters | yes | Identifies this shift's loss |
| `event_revision` | whole number from 1 | yes | Higher = newer |
| `status` | `DETECTED`, `CONFIRMED`, `CANCELLED` | yes | `CONFIRMED` = the plant accepts the figures |
| `unit_code` | text | yes | `Extruder1` |
| `production_date` | `YYYY-MM-DD`, Gregorian | yes | Production day. It runs 06:00 to 06:00 Tehran time |
| `shift_name` | `Day` or `Night` | for a shift | Leave it out when the message covers a whole day |
| `period_start`, `period_end` | time | yes | Start and end of the shift or day. The end is the start of the next one (14:30:00Z, not 14:29:59Z) |
| `planned_t` | tonnes, 0 or more | yes | Planned production |
| `actual_good_t` | tonnes, 0 or more | yes | Actual good production |
| `shortfall_t` | tonnes | yes | `planned_t` − `actual_good_t`. Negative if production was above plan |
| `product_code` | text | no | Grade produced; if several, the one that ran longest |
| `estimated` | true / false | no | `true` if the actual is an estimate, for example after a weigher fault |
| `reasons` | list, up to 10 | no | Tonnes lost per reason. The total must not exceed `shortfall_t`. If left out, operators enter the reasons |

| Period | `period_start` | `period_end` |
|---|---|---|
| Day, 11 December | `2026-12-11T02:30:00Z` | `2026-12-11T14:30:00Z` |
| Night, 11 December (belongs to the date it starts) | `2026-12-11T14:30:00Z` | `2026-12-12T02:30:00Z` |
| Whole day, 11 December | `2026-12-11T02:30:00Z` | `2026-12-12T02:30:00Z` |

**Whole-day message.** Use it only when shift figures are not available, such as during a weigher fault. If shift messages were already sent for that day, cancel them first.

---

## 3. Code list

Use these codes exactly.

| Unit (`unit_code`) | Equipment (`equipment_code`) |
|---|---|
| `POLY1` | `POLY1-R1`, `POLY1-R2`, `POLY1-CMP` |
| `DRY1` | `DRY1-CF`, `DRY1-DRYER` |
| `Extruder1` | `EXT1-Main`, `EXT1-GP`, `EXT1-SC`, `Pelletizer1` |
| `BAG1` | `BAG1-SILO`, `BAG1-BAG` |

`Pelletizer1` is equipment, not a unit: send its stops with `unit_code` `Extruder1`.

| Reason (`reason_code`) | Meaning | Reason (`reason_code`) | Meaning |
|---|---|---|---|
| `MECH-BEARING` | Bearing failure | `PROC-REACTOR` | Reactor upset |
| `MECH-GEARBOX` | Gearbox failure | `PROC-SCREEN` | Screen pack change |
| `MECH-JAM` | Bagging machine jam | `PROC-BLOCKAGE` | Powder conveying blockage |
| `MECH-KNIFE` | Pelletizer knife wear | `FEED-STARVED` | No upstream feed |
| `MECH-SEAL` | Seal leak | `GRADE-CHANGE` | Grade change |
| `MECH-VIBRATION` | High vibration trip | `PLANNED-MAINT` | Planned maintenance |
| `ELEC-TRIP` | Electrical trip | `SPEED-LOSS` | Reduced extrusion rate |
| `INSTR-FAULT` | Instrument fault | `QUALITY-DOWNGRADE` | Quality downgrade |
| `UTIL-POWER` | Utility power dip | | |

Products (`product_code`): `HD5502`, `TRAIN-B`. Please send us any grade that is missing.

## 4. What is rejected

Rejected messages are kept, and an administrator can see the reason. Correct the message and send it again.

- It is not valid JSON, or a required field is missing or has the wrong type.
- A time has no time zone, is more than 5 minutes in the future, or the end is not after the start.
- `unit_code` is not in the code list.
- The same `event_id` and `event_revision` arrive again with different values.
- An event that was cancelled is sent again with a status other than `CANCELLED`.

An unknown reason, equipment or product code does **not** reject the message. The event is stored without that code.

## 5. Please confirm

1. Can you send both messages in this format, and from what date?
2. Who confirms the PLA figures, and how long after the shift ends?
3. Can PI cancel an event that was created by mistake?

---

## Appendix: JSON Schemas

Downtime:

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Downtime",
  "type": "object",
  "required": ["event_id", "event_revision", "status", "unit_code", "start_time"],
  "properties": {
    "event_id": { "type": "string", "minLength": 1, "maxLength": 96 },
    "event_revision": { "type": "integer", "minimum": 1 },
    "status": { "enum": ["OPEN", "CLOSED", "CANCELLED"] },
    "unit_code": { "type": "string", "minLength": 1 },
    "start_time": { "type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?(Z|[+-]\\d{2}:\\d{2})$" },
    "end_time": { "type": ["string", "null"], "pattern": "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,3})?(Z|[+-]\\d{2}:\\d{2})$" },
    "equipment_code": { "type": ["string", "null"] },
    "reason_code": { "type": ["string", "null"] },
    "capacity_loss_fraction": { "type": ["number", "null"], "exclusiveMinimum": 0, "maximum": 1 },
    "description": { "type": ["string", "null"], "maxLength": 500 }
  },
  "allOf": [
    {
      "if": { "properties": { "status": { "const": "CLOSED" } } },
      "then": { "required": ["end_time"], "properties": { "end_time": { "type": "string" } } }
    },
    {
      "if": { "properties": { "status": { "const": "OPEN" } } },
      "then": { "properties": { "end_time": { "type": "null" } } }
    }
  ]
}
```

Production loss (PLA):

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Production loss",
  "type": "object",
  "required": ["event_id", "event_revision", "status", "unit_code", "production_date", "period_start", "period_end", "planned_t", "actual_good_t", "shortfall_t"],
  "properties": {
    "event_id": { "type": "string", "minLength": 1, "maxLength": 96 },
    "event_revision": { "type": "integer", "minimum": 1 },
    "status": { "enum": ["DETECTED", "CONFIRMED", "CANCELLED"] },
    "unit_code": { "type": "string", "minLength": 1 },
    "production_date": { "type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}$" },
    "shift_name": { "enum": ["Day", "Night", null] },
    "period_start": { "type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:00(Z|[+-]\\d{2}:\\d{2})$" },
    "period_end": { "type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:00(Z|[+-]\\d{2}:\\d{2})$" },
    "planned_t": { "type": "number", "minimum": 0 },
    "actual_good_t": { "type": "number", "minimum": 0 },
    "shortfall_t": { "type": "number" },
    "product_code": { "type": ["string", "null"] },
    "estimated": { "type": ["boolean", "null"] },
    "reasons": {
      "type": ["array", "null"],
      "maxItems": 10,
      "items": {
        "type": "object",
        "required": ["reason_code", "quantity_t"],
        "properties": {
          "reason_code": { "type": "string", "minLength": 1 },
          "quantity_t": { "type": "number", "exclusiveMinimum": 0 }
        }
      }
    }
  }
}
```
