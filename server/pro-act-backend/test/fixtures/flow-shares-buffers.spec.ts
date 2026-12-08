import { PeriodAccountingInput } from '../../src/domain/accounting/accounting.types';
import { starvedFraction } from '../../src/domain/accounting/flow-supply';
import { deriveStarvation } from '../../src/domain/accounting/flow-propagation';
import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import { Dec } from '../../src/domain/actuals/decimal';
import { flagsOf, hdpeShift, tehran } from './support/hdpe-engine';
import {
  DRY1,
  EXT1,
  flowInput,
  hdpeRoutes,
  parallelRoutes,
  POLY1,
  quantityByCause,
  R1,
  R2,
  upstream,
} from './support/hdpe-flow';

/**
 * F04 / F05 (7.7b, D-P7-7): feed shares, upstream slowdowns and buffer draw-down / refill on the Extruder1 computed
 * fixture (28 t/h, first-out). The buffer cases put a buffer on DRY1 → Extruder1 in this file only (HDPE has none: F6).
 */
const FIRST_OUT = { overlapAllocation: 'first_out' as const };
const dec = (value: string | null) => (value === null ? null : new Dec(value));

const buffered = (refill: string | null) =>
  hdpeRoutes({
    dry1Ext1: {
      usableInventory: '28',
      drawRatePerHour: '28',
      refillRatePerHour: refill,
    },
  });

/** the Night shift of 3 Nov (18:00–06:00 Tehran) on the same slice */
function nightShift(
  over: Parameters<typeof hdpeShift>[0],
): PeriodAccountingInput {
  const day = hdpeShift(over);
  const window = {
    start: new Date('2026-11-03T14:30:00Z'),
    end: new Date('2026-11-04T02:30:00Z'),
  };
  return {
    ...day,
    window,
    asOf: new Date('2026-11-05T00:00:00Z'),
    slices: day.slices.map((s) => ({ ...s, window })),
  };
}

describe('feed shares, upstream derates and buffers (7.7b, F04, F05)', () => {
  it('OD5: parallel R1, R2 share 0.5: R1 08–10, R2 09–11 → R1 42 t, R2 14 t; Σ 56 t (F04)', () => {
    // the fractional pieces are derates: they claim the performance gap, so the shift makes 336 − 56 = 280 t
    const r = computePeriodAccounting(
      hdpeShift({
        good: '280',
        policy: FIRST_OUT,
        flow: flowInput({
          routes: parallelRoutes('0.5'),
          stops: [
            upstream(R1, 'R1S', '08:00', '10:00'),
            upstream(R2, 'R2S', '09:00', '11:00'),
          ],
        }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({
      R1S: '42.00000000',
      R2S: '14.00000000',
    });
  });

  it('review part 2 M3: a derived occurrence spans its full-stop pieces only — R1 08–10, R2 09–10 at share 0.5: R1 09:00–10:00 (not 08:00), R2 09:00–10:00', () => {
    const derived = deriveStarvation(
      hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({
          routes: parallelRoutes('0.5'),
          stops: [
            upstream(R1, 'R1S', '08:00', '10:00'),
            upstream(R2, 'R2S', '09:00', '10:00'),
          ],
        }),
      }),
    );
    expect(
      derived.occurrences.map((o) => [o.occurrenceId, o.start, o.end]),
    ).toEqual([
      ['R1S', tehran('09:00'), tehran('10:00')],
      ['R2S', tehran('09:00'), tehran('10:00')],
    ]);
  });

  it('review part 2 M3: a cause with fractional pieces only is no stop, so it has no derived occurrence (it ranks by its pieces, like a derate)', () => {
    const derived = deriveStarvation(
      hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({
          routes: parallelRoutes('0.5'),
          stops: [upstream(R1, 'R1S', '08:00', '10:00')],
        }),
      }),
    );
    expect(derived.events.map((e) => e.impactMode)).toEqual(['fractional']);
    expect(derived.occurrences).toEqual([]);
  });

  it("guard (holds after 7.7a already): required feeds (share null) keep today's rule, either stop starves fully", () => {
    const r = computePeriodAccounting(
      hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({
          routes: parallelRoutes(null),
          stops: [
            upstream(R1, 'R1S', '08:00', '10:00'),
            upstream(R2, 'R2S', '09:00', '11:00'),
          ],
        }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({
      R1S: '56.00000000',
      R2S: '28.00000000',
    });
  });

  it('POLY1 slowdown at 0.4 for 2 h on required feeds: starved fraction 0.4, one fractional piece: 22.4 t', () => {
    const slowdown = upstream(POLY1, 'D', '08:00', '10:00', {
      physicalType: 'slowdown',
      oeeComponent: 'performance',
      impactMode: 'fractional',
      impactFraction: '0.4',
    });
    // a derate claims the performance gap: the shift makes 336 − 22.4 = 313.6 t
    const r = computePeriodAccounting(
      hdpeShift({
        good: '313.6',
        policy: FIRST_OUT,
        flow: flowInput({ stops: [slowdown] }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({ D: '22.40000000' });
  });

  it('starvedFraction: required 0.4 alone → 0.4; partial 0.5 × 1 + 0.5 × 1 → 1; required 0.3 with partial 0.5 × 1 → 0.5', () => {
    const feed = (share: string | null, fraction: string) => ({
      share: dec(share),
      fraction: new Dec(fraction),
    });
    expect(starvedFraction([feed(null, '0.4')]).toString()).toBe('0.4');
    expect(
      starvedFraction([feed('0.5', '1'), feed('0.5', '1')]).toString(),
    ).toBe('1');
    expect(
      starvedFraction([feed(null, '0.3'), feed('0.5', '1')]).toString(),
    ).toBe('0.5');
  });

  it('draw-down: DRY1 08:00–09:30 and 10:30–11:30 → 14 t + 14 t = 28 t (F05)', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({
          routes: buffered('14'),
          stops: [
            upstream(DRY1, 'B1', '08:00', '09:30'),
            upstream(DRY1, 'B2', '10:30', '11:30'),
          ],
        }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({
      B1: '14.00000000',
      B2: '14.00000000',
    });
  });

  it('a recorded level of 7 t at 08:00 resets the buffer: a 15 min cover, B1 starves 08:15–09:30 = 35 t', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({
          routes: buffered('14'),
          stops: [upstream(DRY1, 'B1', '08:00', '09:30')],
          levels: [
            {
              fromUnitId: DRY1,
              toUnitId: EXT1,
              at: tehran('08:00'),
              level: '7',
            },
          ],
        }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({ B1: '35.00000000' });
  });

  it("a stored buffered route without refill rate keeps today's numbers (14 t, 0 t) and flags buffer_refill_unknown", () => {
    const r = computePeriodAccounting(
      hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({
          routes: buffered(null),
          stops: [
            upstream(DRY1, 'B1', '08:00', '09:30'),
            upstream(DRY1, 'B2', '10:30', '11:30'),
          ],
        }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({ B1: '14.00000000' });
    expect(flagsOf(r, 'capacity')).toContain('buffer_refill_unknown');
  });

  it('guard (holds after 7.7a already): HDPE route DRY1 → Extruder1 has no buffer, a 1 min DRY1 stop starves 1 min (F6)', () => {
    const r = computePeriodAccounting(
      hdpeShift({
        policy: FIRST_OUT,
        flow: flowInput({ stops: [upstream(DRY1, 'B1', '08:00', '08:01')] }),
      }),
    );
    expect(quantityByCause(r, 'capacity')).toEqual({ B1: '0.46666667' });
  });

  it('review focus 1: POLY1 17:00–20:00 → Day period 28 t, Night period 56 t, both to the POLY1 event', () => {
    const over = {
      policy: FIRST_OUT,
      flow: flowInput({ stops: [upstream(POLY1, 'A', '17:00', '20:00')] }),
    };
    expect(
      quantityByCause(computePeriodAccounting(hdpeShift(over)), 'capacity'),
    ).toEqual({ A: '28.00000000' });
    expect(
      quantityByCause(computePeriodAccounting(nightShift(over)), 'capacity'),
    ).toEqual({ A: '56.00000000' });
  });
});
