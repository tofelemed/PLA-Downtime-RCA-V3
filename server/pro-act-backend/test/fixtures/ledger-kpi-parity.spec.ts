import {
  FlowInput,
  LossEvent,
  PeriodAccounting,
  PeriodAccountingInput,
} from '../../src/domain/accounting/accounting.types';
import {
  computePeriodAccounting,
  withStarvation,
} from '../../src/domain/accounting/period-accounting';
import { Dec } from '../../src/domain/actuals/decimal';
import { KpiMetric } from '../../src/domain/kpi/kpi.types';
import { computePeriodKpis } from '../../src/domain/kpi/period-kpis';
import {
  DAY_WIN,
  eightDp,
  hdpeShift,
  kpiInput,
  KpiOptions,
  kpiValue,
  linesOf,
  stop,
  tehran,
} from './support/hdpe-engine';

/**
 * P5 5.12 (D04, D08, D09): planned overrun, unknown state time and derived starvation follow one rule in the
 * ledger and the KPIs. HDPE-TRAIN Day shift of 3 Nov 2026, 43 200 s, HD5502 at 28 t/h.
 */
function availabilityByClass(
  r: PeriodAccounting,
  ledger: 'plan' | 'capacity',
): Record<string, string> {
  const totals = new Map<string, Dec>();
  for (const l of linesOf(r, ledger)) {
    if (l.kind !== 'availability') continue;
    const key = l.scheduleClass ?? 'none';
    totals.set(key, (totals.get(key) ?? new Dec(0)).plus(l.quantity));
  }
  return Object.fromEntries([...totals].map(([k, q]) => [k, eightDp(q)]));
}

const kpis = (input: PeriodAccountingInput, options: KpiOptions = {}) =>
  computePeriodKpis(kpiInput(withStarvation(input), options));
const row = (drafts: ReturnType<typeof kpis>, metric: string) =>
  drafts.find((d) => d.metric === metric && d.scope.level === 'period');

const plannedStop = (): LossEvent =>
  stop('PM', '08:00', '10:00', {
    scheduleClass: 'planned',
    plannedEnd: tehran('09:30'),
  });

/** DRY1 feeds Extruder1 with no buffer: a 2 h DRY1 stop starves Extruder1 for 2 h */
const DRY1_STOP = stop('DRY1-STOP', '08:00', '10:00');
const FLOW: FlowInput = {
  unitId: 'EXTRUDER1',
  routes: [
    {
      fromUnitId: 'DRY1',
      toUnitId: 'EXTRUDER1',
      role: 'feed',
      usableInventory: '0',
      minLevel: null,
      drawRatePerHour: '28',
      feedShare: null,
      refillRatePerHour: null,
      from: new Date('2026-01-01T00:00:00Z'),
      to: null,
    },
  ],
  upstreamStops: [{ unitId: 'DRY1', event: DRY1_STOP }],
  levels: [],
  maxLevelAgeSeconds: 86_400,
  maxDepth: 8,
  from: new Date('2026-10-27T02:30:00Z'),
};

const D04 = () => hdpeShift({ events: [plannedStop()] });
const D08 = () => hdpeShift({ events: [stop('S', '12:00', '13:00')] });
const D09 = () => hdpeShift({ flow: FLOW });

describe('ledger and KPI follow one rule (5.12)', () => {
  it('a planned stop 08:00–10:00 with planned end 09:30: 42 t planned + 14 t unplanned overrun; KPI A 83.33 % (D04)', () => {
    const input = D04();
    const r = computePeriodAccounting(input);
    expect(availabilityByClass(r, 'plan')).toEqual({
      planned: '42.00000000',
      unplanned: '14.00000000',
    });
    expect(
      linesOf(r, 'plan').find((l) => l.scheduleClass === 'unplanned')?.flags,
    ).toContain('planned_overrun');
    expect(kpiValue(kpis(input), 'availability')).toBe('0.83333333');
  });

  it('the same stop when planned stops do not reduce availability: 1.5 h excluded, 14 t overrun booked; KPI A = 36 000 / 37 800', () => {
    const input = hdpeShift({
      events: [plannedStop()],
      policy: { plannedStopsInsideScheduleReduceAvailability: false },
    });
    const r = computePeriodAccounting(input);
    const exclusion = linesOf(r, 'capacity').filter(
      (l) => l.kind === 'schedule_exclusion',
    );
    expect(exclusion.map((l) => [eightDp(l.quantity), l.flags])).toEqual([
      ['42.00000000', ['exclusion:planned_stop']],
    ]);
    expect(availabilityByClass(r, 'capacity')).toEqual({
      unplanned: '14.00000000',
    });
    expect(kpiValue(kpis(input), 'availability')).toBe('0.95238095');
  });

  it('1 h unknown state time and a 1 h stop: OEE A = 36 000 / 39 600; the row says unknownTimeExcluded (D08)', () => {
    const drafts = kpis(D08(), { unknown: ['08:00', '09:00'] });
    expect(kpiValue(drafts, 'availability')).toBe('0.90909091');
    expect(row(drafts, 'availability')?.cohort).toMatchObject({
      unknownTimeExcluded: true,
    });
  });

  it('O3: with U > 0, P and OEE are provisional unknown_time_in_run and A × P × Q = OEE (308 t made, 11 h of ideal time)', () => {
    const drafts = kpis(
      hdpeShift({ good: '308', events: [stop('S', '12:00', '13:00')] }),
      { unknown: ['08:00', '09:00'] },
    );
    expect(
      ['availability', 'performance', 'quality', 'oee'].map((m) =>
        kpiValue(drafts, m as KpiMetric),
      ),
    ).toEqual(['0.90909091', '1.10000000', '1.00000000', '1.00000000']);
    expect(
      [row(drafts, 'performance'), row(drafts, 'oee')].map((d) => [
        d?.quality,
        d?.reason,
      ]),
    ).toEqual([
      ['provisional', 'unknown_time_in_run'],
      ['provisional', 'unknown_time_in_run'],
    ]);
  });

  it('a period whose scheduled time is all unknown answers no_known_time, not no_scheduled_time (T12.2)', () => {
    const drafts = kpis(hdpeShift(), { unknown: ['06:00', '18:00'] });
    expect(row(drafts, 'availability')).toMatchObject({
      value: null,
      reason: 'no_known_time',
    });
  });

  it('a 1 h stop inside all-unknown state time still counts 3 600 s of downtime in the schedule; the onstream numerator never goes below 0 (O3, P5 exit)', () => {
    const drafts = kpis(D08(), { unknown: ['06:00', '18:00'] });
    expect(row(drafts, 'downtime_in_schedule')?.numerator?.toString()).toBe(
      '3600',
    );
    expect(row(drafts, 'onstream_factor')).toMatchObject({
      value: null,
      reason: 'no_calendar_time',
    });
    expect(row(drafts, 'onstream_factor')?.numerator?.toString()).toBe('0');
  });

  it('starvation from DRY1 (2 h, feed route, no buffer) is in Extruder1 OEE availability, the ledger and, since 7.7d, the DA durations (D09; O5 ended)', () => {
    const input = D09();
    const drafts = kpis(input);
    expect(kpiValue(drafts, 'availability')).toBe('0.83333333');
    expect(row(drafts, 'downtime_external')?.numerator?.toString()).toBe(
      '7200',
    );
    const lines = linesOf(computePeriodAccounting(input), 'capacity').filter(
      (l) => l.kind === 'availability',
    );
    expect(lines.map((l) => [eightDp(l.quantity), l.cause?.eventId])).toEqual([
      ['56.00000000', 'DRY1-STOP'],
    ]);
  });

  it('ledger availability seconds equal KPI (OEE) stopped seconds on the D04, D08 and D09 fixtures (parity)', () => {
    for (const input of [D04(), D08(), D09()]) {
      const r = computePeriodAccounting(input);
      const tonnes = linesOf(r, 'capacity')
        .filter((l) => l.kind === 'availability')
        .reduce((sum, l) => sum.plus(l.quantity), new Dec(0));
      const ledgerSeconds = tonnes.div(28).mul(3600);
      const a = row(kpis(input), 'availability');
      const stopped = a?.denominator?.minus(a.numerator ?? 0);
      expect(stopped?.toFixed(4)).toBe(ledgerSeconds.toFixed(4));
    }
    expect(DAY_WIN.end.getTime() - DAY_WIN.start.getTime()).toBe(43_200_000);
  });
});
