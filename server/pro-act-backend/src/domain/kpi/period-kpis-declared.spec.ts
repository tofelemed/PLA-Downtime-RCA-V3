import {
  LossEvent,
  PeriodAccountingInput,
} from '../accounting/accounting.types';
import { KpiDraft, KpiMetric } from './kpi.types';
import {
  at,
  event,
  HOUR,
  input,
  period,
  run,
  str,
} from '../../../test/fixtures/support/period-kpi-world';

/**
 * T5 (owner decision 2026-12-12): on the declared basis the operational OEE takes its good output from the period's
 * declared actual. World: 8 h shift, 1 h stop, sustained 100 t/h, meter readings 600 t gross / 570 t good.
 */
const POLICY = {
  microStopSeconds: 60,
  derateComponent: 'performance' as const,
  plannedStopsInsideScheduleReduceAvailability: true,
  epsilon: '0.000001',
  lossBasis: 'declared' as const,
  targetSource: 'declared' as const,
  stopsCrossCheck: false,
  identityTolerance: 0,
};

function declaredLoss(
  actual: number | null,
  extra: Partial<NonNullable<LossEvent['declaredFigures']>> = {},
): LossEvent {
  return event('pla', 0, 8 * HOUR, {
    physicalType: 'production_loss',
    oeeComponent: 'none',
    impactMode: 'measured',
    quantity: '100',
    productionDate: '2027-03-03',
    shiftName: 'A',
    declaredFigures: {
      planned: 800,
      actual,
      shortfall: 100,
      uom: 't',
      measurementQuality: null,
      weigherFault: null,
      qualityNote: null,
      sourceStatus: 'CONFIRMED',
      plan: null,
      piSource: null,
      ...extra,
    },
  });
}

function declaredInput(
  events: LossEvent[],
  extra: Partial<PeriodAccountingInput> = {},
): PeriodAccountingInput {
  return input({
    policy: POLICY,
    period: {
      localDate: '2027-03-03',
      shiftName: 'A',
      grain: 'shift',
      dateWindows: [{ start: at(0), end: at(8 * HOUR) }],
    },
    events: [event('stop', HOUR, 2 * HOUR), ...events],
    ...extra,
  });
}

const slice = (all: KpiDraft[], metric: KpiMetric) =>
  all.find((k) => k.metric === metric && k.scope.level === 'slice')!;

describe('T5: declared OEE good output from the PLA actual', () => {
  it('declared actual present: OEE = 700 t ÷ 100 t/h over the 8 h schedule; P and Q unavailable', () => {
    const kpis = run(declaredInput([declaredLoss(700)]));
    const oee = period(kpis, 'oee');
    expect(str(oee.value)).toBe('0.875');
    expect(str(oee.numerator)).toBe(String(7 * HOUR));
    expect(str(oee.denominator)).toBe(String(8 * HOUR));
    expect(str(period(kpis, 'availability').value)).toBe('0.875');
    expect(period(kpis, 'performance').value).toBeNull();
    expect(period(kpis, 'performance').reason).toBe('quality_evidence_missing');
    expect(period(kpis, 'quality').value).toBeNull();
    expect(str(slice(kpis, 'oee').value)).toBe('0.875');
  });

  it('an estimated declared actual makes OEE provisional', () => {
    const kpis = run(
      declaredInput([declaredLoss(700, { measurementQuality: 'SUBSTITUTED' })]),
    );
    expect(period(kpis, 'oee').quality).toBe('provisional');
    expect(period(kpis, 'oee').reason).toBe('declared_actual_estimated');
  });

  it('declared actual in another unit than the slice: OEE unavailable (uom_mismatch), never converted', () => {
    const kpis = run(declaredInput([declaredLoss(700, { uom: 'kg' })]));
    expect(period(kpis, 'oee').value).toBeNull();
    expect(period(kpis, 'oee').reason).toBe('uom_mismatch');
  });

  it('several slices: the period OEE from the declared actual, the slices say declared_single_slice', () => {
    const half = { start: at(0), end: at(4 * HOUR) };
    const rest = { start: at(4 * HOUR), end: at(8 * HOUR) };
    const base = declaredInput([declaredLoss(700)]);
    const [first] = base.slices;
    const kpis = run({
      ...base,
      slices: [
        { ...first, sliceId: 'S1', window: half },
        { ...first, sliceId: 'S2', productId: 'P2', window: rest },
      ],
    });
    expect(str(period(kpis, 'oee').value)).toBe('0.875');
    expect(slice(kpis, 'oee').value).toBeNull();
    expect(slice(kpis, 'oee').reason).toBe('declared_single_slice');
  });

  it('declared actual absent: OEE keeps the meter readings (570 t good)', () => {
    const withNull = run(declaredInput([declaredLoss(null)]));
    const noEvent = run(declaredInput([]));
    for (const kpis of [withNull, noEvent]) {
      expect(str(period(kpis, 'oee').value)).toBe('0.7125');
      expect(str(period(kpis, 'quality').value)).toBe('0.95');
    }
  });

  it('computed basis: OEE keeps the meter readings even with a declared event', () => {
    const kpis = run(
      declaredInput([declaredLoss(700)], {
        policy: { ...POLICY, lossBasis: 'computed' },
      }),
    );
    expect(str(period(kpis, 'oee').value)).toBe('0.7125');
    expect(str(period(kpis, 'quality').value)).toBe('0.95');
  });
});
