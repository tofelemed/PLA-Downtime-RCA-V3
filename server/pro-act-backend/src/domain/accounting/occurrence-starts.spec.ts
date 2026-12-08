import { occurrenceStarts } from './occurrence-starts';
import type { LossEvent } from './accounting.types';

const at = (hhmm: string) => new Date(`2026-11-03T${hhmm}:00Z`);

function event(id: string, occurrenceId: string, start: string): LossEvent {
  return {
    eventId: id,
    revisionId: null,
    revision: null,
    occurrenceId,
    physicalType: 'downtime',
    start: at(start),
    end: null,
    scheduleClass: 'unplanned',
    oeeComponent: 'availability',
    impactMode: 'full_stop',
    impactFraction: null,
    quantity: null,
    reasonCodeId: null,
    impactCodeId: null,
    failureMode: null,
  };
}

describe('occurrenceStarts (5.11, D01)', () => {
  it('takes the known extent first, else the earliest event of the occurrence', () => {
    const starts = occurrenceStarts({
      events: [
        event('a2', 'oA', '09:00'),
        event('a1', 'oA', '08:40'),
        event('b', 'oB', '08:50'),
      ],
      occurrences: [{ occurrenceId: 'oB', start: at('07:00'), end: null }],
    });
    expect(starts.get('oA')).toEqual(at('08:40'));
    expect(starts.get('oB')).toEqual(at('07:00'));
  });
});
