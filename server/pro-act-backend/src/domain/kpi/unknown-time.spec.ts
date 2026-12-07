import { Dec, formatDec } from '../actuals/decimal';
import type { Segment } from '../accounting/accounting.types';
import type { StateSegment } from '../reliability/unit-state';
import { netOfUnknown, unknownSecondsOf } from './unknown-time';

const at = (h: number) => new Date(Date.UTC(2026, 10, 3, h));

function segment(from: number, to: number, excluded = false): Segment {
  return {
    start: at(from),
    end: at(to),
    seconds: new Dec((to - from) * 3600),
    excluded,
    exclusionKind: excluded ? 'planned_stop' : null,
    sustained: null,
    planning: null,
    stops: [],
    microStops: [],
    derates: [],
    transitions: [],
  };
}

const unknown = (from: number, to: number): StateSegment => ({
  start: at(from),
  end: at(to),
  state: 'unknown',
  unknownReason: 'no_data',
});

describe('unknown time (5.12, D08)', () => {
  it('counts unknown state seconds inside the non-excluded segments only (T12.7)', () => {
    const timeline: StateSegment[] = [
      unknown(1, 3),
      { start: at(3), end: at(4), state: 'running', unknownReason: null },
    ];
    const segments = [segment(0, 2), segment(2, 3, true), segment(3, 4)];
    expect(formatDec(unknownSecondsOf(timeline, segments))).toBe('3600');
  });

  it('takes U off the scheduled time, clamped at 0; stopped time stays', () => {
    const terms = { scheduled: new Dec(43200), stopped: new Dec(3600) };
    expect(netOfUnknown(terms, new Dec(3600))).toEqual({
      scheduled: new Dec(39600),
      stopped: new Dec(3600),
    });
    expect(netOfUnknown(terms, new Dec(50000)).scheduled.toString()).toBe('0');
  });
});
