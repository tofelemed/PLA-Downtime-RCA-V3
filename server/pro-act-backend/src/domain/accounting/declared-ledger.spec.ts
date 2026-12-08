import { Dec, formatDec } from '../actuals/decimal';
import {
  LossEvent,
  LossLineDraft,
  PeriodAccountingInput,
  SliceInput,
} from './accounting.types';
import {
  chooseDeclaredEvent,
  computeDeclaredAccounting,
  DECLARED_SINGLE_SLICE,
} from './declared-ledger';
import {
  readStopsCrossCheck,
  shareQuantities,
  stopsCrossCheckFlag,
} from './declared-lines';
import { computePeriodAccounting } from './period-accounting';
import { normaliseReasonWeights } from '../events/reason-weights';
import {
  DAY3_KEY,
  DAY_3NOV,
  DAY_SHIFT_KEY,
  OT_MIDNIGHT_3NOV,
  SHIFT_WINDOWS_3NOV,
  win,
} from '../../../test/fixtures/cadence/hdpe-cadence';
import type { DeclaredPeriodKey } from './declared-match';
import type { CadenceWindow } from '../../../test/fixtures/cadence/hdpe-cadence';

const START = new Date('2027-03-03T02:30:00Z');
const END = new Date('2027-03-04T02:30:00Z');

function productionLoss(
  id: string,
  figures: { shortfall: number; uom?: string | null },
): LossEvent {
  return {
    eventId: id,
    revisionId: null,
    revision: null,
    occurrenceId: `occ-${id}`,
    physicalType: 'production_loss',
    start: START,
    end: END,
    scheduleClass: 'unplanned',
    oeeComponent: 'none',
    impactMode: 'measured',
    impactFraction: null,
    quantity: String(figures.shortfall),
    reasonCodeId: 'R1',
    impactCodeId: null,
    failureMode: null,
    productionDate: '2027-03-03',
    shiftName: null,
    declaredFigures: {
      planned: 1000,
      actual: 1000 - figures.shortfall,
      shortfall: figures.shortfall,
      uom: figures.uom === undefined ? 't' : figures.uom,
      measurementQuality: null,
      weigherFault: null,
      qualityNote: null,
      sourceStatus: 'CONFIRMED',
      plan: null,
      piSource: null,
    },
  };
}

function slice(id: string): SliceInput {
  return {
    sliceId: id,
    window: { start: START, end: END },
    uom: 't',
    sustainedRates: null,
    planningRates: [],
    target: '1000',
    actuals: { gross: '970', good: '968', uom: 't' },
    concurrent: false,
  };
}

function input(
  events: LossEvent[],
  overrides: Partial<PeriodAccountingInput> = {},
): PeriodAccountingInput {
  return {
    window: { start: START, end: END },
    periodExcluded: false,
    periodExclusionKind: null,
    schedule: [],
    events,
    slices: [slice('S1')],
    asOf: END,
    period: {
      localDate: '2027-03-03',
      shiftName: null,
      grain: 'day',
      dateWindows: [{ start: START, end: END }],
    },
    reasonComponents: { 'a:R1': 'availability', 'b:R1': 'availability' },
    policy: {
      microStopSeconds: 60,
      derateComponent: 'performance',
      plannedStopsInsideScheduleReduceAvailability: true,
      epsilon: '0.000001',
      lossBasis: 'declared',
      targetSource: 'declared',
      stopsCrossCheck: false,
      identityTolerance: 0,
    },
    ...overrides,
  };
}

const COMPONENTS = { 'a:R1': 'availability', 'a:R2': 'performance' } as const;

/** A 54 t declared loss carrying a gateway partial split (decision 15): weights only, no reason code. */
function partialLoss(weights: readonly string[]): LossEvent {
  return {
    ...productionLoss('a', { shortfall: 54 }),
    reasonCodeId: null,
    reasonWeights: weights.map((weight, i) => ({
      reasonCodeId: `R${i + 1}`,
      weight,
    })),
  };
}

const shareLines = (result: { lines: LossLineDraft[] }): string[] =>
  result.lines
    .filter((l) => l.kind !== 'residual')
    .map((l) => formatDec(l.quantity));

const residual = (result: { lines: LossLineDraft[] }): Dec =>
  result.lines.find((l) => l.kind === 'residual')?.quantity ?? new Dec(NaN);

describe('shareQuantities', () => {
  it('adds up to the shortfall exactly, the last share taking the remainder', () => {
    const parts = shareQuantities(new Dec('10'), [
      new Dec('0.33333333'),
      new Dec('0.33333333'),
      new Dec('0.33333334'),
    ]);
    expect(parts.map(formatDec)).toEqual([
      '3.3333333',
      '3.3333333',
      '3.3333334',
    ]);
    expect(formatDec(parts.reduce((a, b) => a.plus(b)))).toBe('10');
  });

  it('a person-saved split stores signed weights adding up to exactly 1, so the remainder is always absorbed (P5 review M9)', () => {
    const result = normaliseReasonWeights(
      [
        { reasonCodeId: 'a', quantity: '13' },
        { reasonCodeId: 'b', quantity: '11' },
        { reasonCodeId: 'c', quantity: '7' },
        { reasonCodeId: 'r', quantity: '2', recovery: true },
      ],
      { durationSeconds: null, quantity: 29 },
    );
    const stored = result.ok ? (result.weights ?? []) : [];
    const signed = stored.map((w) =>
      w.recovery ? new Dec(w.weight).neg() : new Dec(w.weight),
    );
    expect(formatDec(signed.reduce((a, b) => a.plus(b)))).toBe('1');
    const parts = shareQuantities(new Dec('29.3'), signed);
    expect(formatDec(parts.reduce((a, b) => a.plus(b)))).toBe('29.3');
  });

  it('a partial split (Σ w < 1) gives each share shortfall × w, no remainder (5.14)', () => {
    const parts = shareQuantities(new Dec('54'), [
      new Dec('0.5'),
      new Dec('0.35'),
    ]);
    expect(parts.map(formatDec)).toEqual(['27', '18.9']);
  });

  it('gives no parts without weights', () => {
    expect(shareQuantities(new Dec(5), [])).toEqual([]);
  });
});

describe('stops cross-check flag', () => {
  it('round-trips as { stops_cross_check: { quantity, uom } }', () => {
    const flag = stopsCrossCheckFlag(new Dec('150.5'), 't');
    expect(flag).toBe('stops_cross_check:150.5:t');
    expect(readStopsCrossCheck(['unaccounted', flag])).toEqual({
      stops_cross_check: { quantity: '150.5', uom: 't' },
    });
    expect(readStopsCrossCheck(['unaccounted'])).toBeNull();
  });
});

describe('chooseDeclaredEvent', () => {
  it('takes the lowest id of several events for the period window', () => {
    const chosen = chooseDeclaredEvent(
      input([
        productionLoss('b', { shortfall: 1 }),
        productionLoss('a', { shortfall: 2 }),
      ]),
    );
    expect(chosen.event?.eventId).toBe('a');
    expect(chosen.duplicate).toBe(true);
  });

  it('of the same window, the earliest recorded wins before the id', () => {
    const at = (iso: string) => new Date(iso);
    const chosen = chooseDeclaredEvent(
      input([
        {
          ...productionLoss('a', { shortfall: 2 }),
          createdAt: at('2027-03-04T09:00:00Z'),
        },
        {
          ...productionLoss('b', { shortfall: 1 }),
          createdAt: at('2027-03-04T08:00:00Z'),
        },
      ]),
    );
    expect(chosen.event?.eventId).toBe('b');
  });

  it('the duplicate flag names the event the figures come from', () => {
    const result = computeDeclaredAccounting(
      input([
        productionLoss('b', { shortfall: 1 }),
        productionLoss('a', { shortfall: 2 }),
      ]),
    );
    expect(result.totals[0].flags).toEqual(
      expect.arrayContaining([
        'duplicate_declared_loss',
        'declared_loss_chosen:a',
      ]),
    );
  });
});

describe('computeDeclaredAccounting', () => {
  it('uses the first slice only and flags declared_single_slice (D4)', () => {
    const result = computeDeclaredAccounting(
      input([productionLoss('a', { shortfall: 32 })], {
        slices: [slice('S1'), slice('S2')],
      }),
    );
    expect(result.totals.map((t) => t.sliceId)).toEqual(['S1']);
    expect(result.totals[0].flags).toContain(DECLARED_SINGLE_SLICE);
    expect(result.lines.every((l) => l.sliceId === 'S1')).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('never converts units: figures in another unit give no lines', () => {
    const result = computeDeclaredAccounting(
      input([productionLoss('a', { shortfall: 32, uom: 'kg' })]),
    );
    expect(result.lines).toEqual([]);
    expect(result.totals[0].flags).toContain('uom_mismatch');
    expect(result.totals[0].residual).toBeNull();
  });

  it('5.4 (P05): T on the figures and t on the slice still books the lines', () => {
    const result = computeDeclaredAccounting(
      input([productionLoss('a', { shortfall: 32, uom: 'T' })]),
    );
    expect(result.lines.filter((l) => l.kind !== 'residual')).not.toEqual([]);
    expect(result.totals[0].flags).not.toContain('uom_mismatch');
  });

  it('5.4 (P05): a missing uom books no line and flags uom_missing', () => {
    const result = computeDeclaredAccounting(
      input([productionLoss('a', { shortfall: 32, uom: null })]),
    );
    expect(result.lines).toEqual([]);
    expect(result.totals[0].flags).toContain('uom_missing');
  });

  it('5.4: a slice without a unit books no declared line and flags uom_missing', () => {
    const result = computeDeclaredAccounting(
      input([productionLoss('a', { shortfall: 32 })], {
        slices: [{ ...slice('S1'), uom: null }],
      }),
    );
    expect(result.lines).toEqual([]);
    expect(result.totals[0].flags).toContain('uom_missing');
  });

  it('5.5 (D02): the component is read per event and reason', () => {
    const result = computeDeclaredAccounting(
      input([productionLoss('a', { shortfall: 32 })], {
        reasonComponents: { 'a:R1': 'quality', 'z:R1': 'availability' },
      }),
    );
    expect(result.lines.filter((l) => l.kind === 'quality')).toHaveLength(1);
  });

  it('5.5 (D02): a code that is not the plant’s books unaccounted_classified, flagged reason_not_plant_code', () => {
    const result = computeDeclaredAccounting(
      input([productionLoss('a', { shortfall: 32 })], {
        notPlantCodes: ['a:R1'],
      }),
    );
    const share = result.lines.find((l) => l.kind !== 'residual');
    expect(share?.kind).toBe('unaccounted_classified');
    expect(share?.oeeComponent).toBeNull();
    expect(share?.flags).toContain('reason_not_plant_code');
    expect(result.totals[0].flags).toContain('reason_not_plant_code');
  });

  it('5.14: 0.5 + 0.35 of a 54 t shortfall books 27 t + 18.9 t and leaves 8.1 t unaccounted', () => {
    const result = computeDeclaredAccounting(
      input([partialLoss(['0.5', '0.35'])], { reasonComponents: COMPONENTS }),
    );
    expect(shareLines(result)).toEqual(['27', '18.9']);
    expect(formatDec(residual(result))).toBe('8.1');
  });

  it('5.14 (T14.1): one stored 0.5 weight and no reasonCodeId books 27 t and leaves 27 t — never 54 t', () => {
    const result = computeDeclaredAccounting(
      input([partialLoss(['0.5'])], { reasonComponents: COMPONENTS }),
    );
    expect(shareLines(result)).toEqual(['27']);
    expect(formatDec(residual(result))).toBe('27');
  });

  it('has no result without a slice', () => {
    const result = computeDeclaredAccounting(input([], { slices: [] }));
    expect(result).toEqual({
      lines: [],
      totals: [],
      issues: [],
      segmentCount: 0,
    });
  });

  it('a shortfall ≤ 0 is no loss line; the gap stays in the totals', () => {
    const result = computeDeclaredAccounting(
      input([productionLoss('a', { shortfall: 0 })]),
    );
    expect(result.lines.map((l) => l.kind)).toEqual(['residual']);
    expect(result.issues).toEqual([]);
  });
});

describe('computed mode', () => {
  it('a production loss event produces no line (2.8 behaviour)', () => {
    const declared = input([productionLoss('a', { shortfall: 32 })]);
    const computed = {
      ...declared,
      policy: { ...declared.policy, lossBasis: 'computed' as const },
    };
    const result = computePeriodAccounting(computed);
    expect(result.lines.some((l) => l.cause?.eventId === 'a')).toBe(false);
    expect(result.lines.some((l) => l.basis === 'declared')).toBe(false);
  });
});

/** P4 4.6 (I10): HDPE-TRAIN 3 Nov 2026, HD5502 figures in t. Test data only. */
describe('declared events matched by production date and shift (I10)', () => {
  const declaredInput = (given: {
    period: DeclaredPeriodKey;
    events: LossEvent[];
  }): PeriodAccountingInput => {
    const { window, ...key } = given.period;
    const base = input(given.events);
    return {
      ...base,
      window,
      asOf: window.end,
      slices: [{ ...slice('S1'), window }],
      period: {
        ...key,
        dateWindows: key.grain === 'day' ? [window] : SHIFT_WINDOWS_3NOV,
      },
    };
  };
  const lossEvent = (
    productionDate: string,
    shiftName: string | null,
    w: CadenceWindow,
    figures: { planned: number; actual: number; shortfall: number },
  ): LossEvent => {
    const base = productionLoss('pl', { shortfall: figures.shortfall });
    return {
      ...base,
      productionDate,
      shiftName,
      start: win(w).start,
      end: win(w).end,
      declaredFigures: base.declaredFigures && {
        ...base.declaredFigures,
        ...figures,
      },
    };
  };
  const planTotals = (period: DeclaredPeriodKey, event: LossEvent) => {
    const result = computePeriodAccounting(
      declaredInput({ period, events: [event] }),
    );
    return result.totals.find((t) => t.ledger === 'plan');
  };
  const HD5502 = { planned: 672, actual: 618, shortfall: 54 };

  it('I10: the 00:00–24:00 OT day books the 06:00 day period, flagged declared_date_window_mismatch', () => {
    const totals = planTotals(
      DAY3_KEY,
      lossEvent('2026-11-03', null, OT_MIDNIGHT_3NOV, HD5502),
    );
    expect(totals && formatDec(totals.target ?? new Dec(0))).toBe('672');
    expect(totals && formatDec(totals.actual ?? new Dec(0))).toBe('618');
    expect(totals?.flags).toContain('declared_date_window_mismatch');
  });

  it('R2: a day message under shift grain leaves the Day shift missing and says why', () => {
    const totals = planTotals(
      DAY_SHIFT_KEY,
      lossEvent('2026-11-03', null, DAY_3NOV, HD5502),
    );
    expect(totals?.flags).toEqual(
      expect.arrayContaining([
        'declared_loss_missing',
        'declared_grain_mismatch',
      ]),
    );
  });

  it('a weigher fault or a substituted value flags declared_actual_estimated; GOOD or none does not (4.7)', () => {
    const withQuality = (
      measurementQuality: string | null,
      weigherFault: boolean | null,
    ) => {
      const event = lossEvent('2026-11-03', null, DAY_3NOV, HD5502);
      return {
        ...event,
        declaredFigures: event.declaredFigures && {
          ...event.declaredFigures,
          measurementQuality,
          weigherFault,
        },
      };
    };
    const flagsOf = (event: LossEvent) =>
      planTotals(DAY3_KEY, event)?.flags ?? [];
    expect(flagsOf(withQuality('SUBSTITUTED', null))).toContain(
      'declared_actual_estimated',
    );
    expect(flagsOf(withQuality(null, true))).toContain(
      'declared_actual_estimated',
    );
    expect(flagsOf(withQuality('GOOD', false))).not.toContain(
      'declared_actual_estimated',
    );
    expect(flagsOf(withQuality(null, null))).not.toContain(
      'declared_actual_estimated',
    );
  });

  it('an event of the period window but another production date is not the period’s', () => {
    const chosen = chooseDeclaredEvent(
      declaredInput({
        period: DAY3_KEY,
        events: [lossEvent('2026-11-04', null, DAY_3NOV, HD5502)],
      }),
    );
    expect(chosen).toMatchObject({ event: null, grainMismatch: false });
  });
});
