import { DOWNTIME_STOP } from '../../../src/intake/adapters/mqtt/gateway/message-types/downtime-stop';
import { PLA_DECLARED } from '../../../src/intake/adapters/mqtt/gateway/message-types/pla-declared';
import { TOPICS } from '../test-weeks/publisher';
import {
  journeyPlaMessage,
  journeyStopMessage,
  phaseMessages,
  PHASES,
  stopRevisions,
} from './journey-messages';
import { JOURNEY_DAYS, JOURNEY_STOPS, journeyStop } from './journey-schedule';

describe('journey days gateway messages (flat OT format, docs/MQTT_PAYLOADS_FOR_OT.md)', () => {
  it('every revision of every stop and both declared days parse as OT messages', () => {
    const stops = JOURNEY_STOPS.flatMap((s) =>
      stopRevisions(s).map((r) => journeyStopMessage(s, r.revision)),
    );
    const days = JOURNEY_DAYS.flatMap((d) => [
      journeyPlaMessage(d, 1, 'DETECTED'),
      journeyPlaMessage(d, 2, 'CONFIRMED'),
    ]);
    stops.forEach((m) => expect(() => DOWNTIME_STOP.parse(m)).not.toThrow());
    days.forEach((m) => expect(() => PLA_DECLARED.parse(m)).not.toThrow());
  });

  it('the declared day is one daily total of Extruder1 over 06:00 → 06:00 Tehran, 240 / 208 / 32 on 29 Oct, with no reason split', () => {
    expect(journeyPlaMessage('2026-10-29', 2, 'CONFIRMED')).toEqual({
      event_id: 'MRN-HDPE-EXT1-PLA-20261029-DAILY',
      event_revision: 2,
      status: 'CONFIRMED',
      unit_code: 'Extruder1',
      production_date: '2026-10-29',
      period_start: '2026-10-29T02:30:00Z',
      period_end: '2026-10-30T02:30:00Z',
      product_code: 'HD5502',
      planned_t: 240,
      actual_good_t: 208,
      shortfall_t: 32,
      estimated: false,
    });
    const day = journeyPlaMessage('2026-10-28', 1, 'DETECTED');
    expect(day).not.toHaveProperty('shift_name');
    expect(day).not.toHaveProperty('reasons');
  });

  it('the worked stop opens without an end or a reason, closes at 19:40 plant time, and OT re-codes it ELEC-TRIP in revision 3', () => {
    const worked = journeyStop('WORKED');
    const [open, closed, recoded] = stopRevisions(worked).map((r) =>
      journeyStopMessage(worked, r.revision),
    );
    expect(open).toMatchObject({
      event_id: 'MRN-HDPE-EXT1-DT-20261028T1535Z',
      event_revision: 1,
      status: 'OPEN',
      equipment_code: 'EXT1-Main',
    });
    expect(open).not.toHaveProperty('end_time');
    expect(open).not.toHaveProperty('reason_code');
    expect(closed).toMatchObject({
      event_revision: 2,
      status: 'CLOSED',
      end_time: '2026-10-28T16:10:00Z',
    });
    expect(closed).not.toHaveProperty('reason_code');
    expect(recoded).toMatchObject({
      event_revision: 3,
      status: 'CLOSED',
      reason_code: 'ELEC-TRIP',
    });
  });

  it('the unknown reason arrives as SCREEN-CHANGE and its revision 2 corrects only the end and the text; the first trip gets a later end after the merge', () => {
    const screen = journeyStop('SCREEN');
    const [first, second] = stopRevisions(screen).map((r) =>
      journeyStopMessage(screen, r.revision),
    );
    expect(first).toMatchObject({
      event_revision: 1,
      status: 'CLOSED',
      end_time: '2026-10-28T13:42:00Z',
      reason_code: 'SCREEN-CHANGE',
    });
    expect(second).toMatchObject({
      event_revision: 2,
      end_time: '2026-10-28T13:45:00Z',
    });
    expect(second).not.toHaveProperty('reason_code');
    const tripA = journeyStop('TRIP-A');
    expect(stopRevisions(tripA).map((r) => r.end)).toEqual([
      '2026-10-28T14:35:00Z',
      '2026-10-28T14:36:00Z',
    ]);
    const pelletizer = journeyStop('PELLETIZER');
    expect(journeyStopMessage(pelletizer, 1)).toMatchObject({
      event_id: 'MRN-HDPE-PEL1-DT-20261028T1300Z',
      unit_code: 'Pelletizer1',
      status: 'CLOSED',
    });
    expect(journeyStopMessage(pelletizer, 1)).not.toHaveProperty(
      'equipment_code',
    );
    expect(journeyStopMessage(pelletizer, 2)).toMatchObject({
      event_id: 'MRN-HDPE-PEL1-DT-20261028T1300Z',
      event_revision: 2,
      unit_code: 'Extruder1',
      equipment_code: 'Pelletizer1',
    });
  });

  it('the phases publish in journey order on the PLA and downtime topics, the duplicate of the worked stop’s revision 2 included', () => {
    expect(PHASES).toEqual([
      'oct28-open',
      'oct28-close',
      'oct28-screen-revision',
      'oct28-pelletizer-correction',
      'oct28-trip-revision',
      'oct28-source-recode',
      'oct28-confirm',
      'oct29-open',
      'oct29-confirm',
      'oct29-late-stops',
    ]);
    const close = phaseMessages('oct28-close');
    expect(close.map((m) => m.payload.event_revision)).toEqual([2, 2]);
    expect(close[0]).toEqual(close[1]);
    const open = phaseMessages('oct28-open');
    expect(open.filter((m) => m.topic === TOPICS.pla)).toHaveLength(1);
    expect(open.filter((m) => m.topic === TOPICS.downtime)).toHaveLength(5);
    const late = phaseMessages('oct29-late-stops').map(
      (m) => m.payload.event_id,
    );
    expect(late).toEqual([
      'MRN-HDPE-EXT1-DT-20261029T0230Z',
      'MRN-HDPE-EXT1-DT-20261029T0230Z',
      'MRN-HDPE-DRY1-DT-20261029T0430Z',
      'MRN-HDPE-DRY1-DT-20261029T0430Z',
      'MRN-HDPE-EXT1-DT-20261029T0600Z',
      'MRN-HDPE-EXT1-DT-20261029T0600Z',
    ]);
    const confirm = phaseMessages('oct29-confirm');
    expect(confirm.map((m) => [m.topic, m.payload.status])).toEqual([
      [TOPICS.pla, 'CONFIRMED'],
    ]);
  });
});
