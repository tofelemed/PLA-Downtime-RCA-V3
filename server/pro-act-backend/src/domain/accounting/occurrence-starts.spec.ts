import { firstOutOrder, occurrenceStarts } from './occurrence-starts';
import { cappedDerates } from './derate-cap';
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

describe('firstOutOrder (7.7a, D-P7-6)', () => {
  const derate = (
    id: string,
    fraction: string,
    over: Partial<LossEvent> = {},
  ): LossEvent => ({
    ...event(id, id, '08:00'),
    physicalType: 'slowdown',
    oeeComponent: 'performance',
    impactMode: 'fractional',
    impactFraction: fraction,
    ...over,
  });

  it('ranks by occurrence start, then a recorded event before a derived one, then occurrence id', () => {
    const starts = new Map([
      ['A', at('08:00')],
      ['B', at('07:00')],
      ['Z', at('08:00')],
    ]);
    const derived = { ...event('A', 'A', '08:00'), starvedFrom: 'u-poly1' };
    const sorted = [derived, event('Z', 'Z', '08:00'), event('B', 'B', '09:00')]
      .sort(firstOutOrder(starts))
      .map((e) => e.eventId);
    expect(sorted).toEqual(['B', 'Z', 'A']);
  });

  it('tie on equal start in cappedDerates: a recorded derate ranks before a derived one (OWN 0.7 kept, D capped to 0.3)', () => {
    const own = derate('OWN', '0.7');
    const derived = derate('D', '0.4', { starvedFrom: 'u-poly1' });
    const capped = cappedDerates(
      [derived, own],
      'first_out',
      new Map([
        ['OWN', at('08:00')],
        ['D', at('08:00')],
      ]),
    );
    expect(
      Object.fromEntries(
        capped.map((c) => [c.event.eventId, c.fraction.toString()]),
      ),
    ).toEqual({ OWN: '0.7', D: '0.3' });
  });
});
