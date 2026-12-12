import { describe, expect, it } from 'vitest';
import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { downtimeCards, oeeCard, periodsCard, planCards, rcaCards } from './overview-cards';

const total = (over: Partial<ReconciliationTrendBucketView> = {}): ReconciliationTrendBucketView => ({
  key: 'total',
  uom: 't',
  unaccounted: null,
  overAccounted: null,
  overproduction: null,
  plan: '5430',
  actual: '5010',
  shortfall: '420',
  unexplained: '120',
  explained: '300',
  unexplainedOfPlan: '0.022',
  unexplainedOfShortfall: '0.286',
  unexplainedTarget: null,
  unexplainedAboveTarget: false,
  periods: 30,
  excludedSlices: 0,
  ...over,
});

const kpi = (metric: string, value: string | null, reason: string | null = null): KpiAggregateView => ({ metric, numerator: null, denominator: null, value, unit: '', quality: 'ok', reason, rows: 1, missing: 0 });

describe('Overview cards (owner P01 D1: ten server figures, the rest on hover)', () => {
  it('production: Actual, Below plan, Not explained, each value a server total, the supporting figures in the hover line', () => {
    const [actual, below, unexplained] = planCards(total());
    expect([actual.label, below.label, unexplained.label]).toEqual(['Actual production', 'Below plan', 'Not explained by a cause']);
    expect(actual.value).toBe('5,010 t');
    expect(actual.caption).toBe('Output recorded over the approved periods · plan 5,430 t');
    expect(below.caption).toBe('Planned output that was not produced · 300 t explained by causes');
    expect(unexplained.caption).toBe('Part of below plan with no cause given yet · 28.6 % of below plan');
    expect(unexplained.alert).toBeUndefined();
  });

  it('flags Not explained "Above target" only when the server says so', () => {
    expect(planCards(total({ unexplainedAboveTarget: true }))[2].alert).toBe('Above target');
  });

  it('shows "—" without totals', () => {
    expect(planCards(undefined).map((card) => card.value)).toEqual([null, null, null]);
  });

  it('OEE: the operational figure, A × P × Q and the meter-readings note in the hover line', () => {
    const card = oeeCard([kpi('oee', '0.784'), kpi('availability', '0.94'), kpi('performance', '0.87'), kpi('quality', '0.96')], 'OEE from meter readings for HDPE Extruder 1', undefined);
    expect(card.value).toMatch(/78\.4/);
    expect(card.caption).toMatch(/^Availability × Performance × Quality · A 94.* · P 87.* · Q 96.* · OEE from meter readings for HDPE Extruder 1$/);
  });

  it('a declared unit (KPI engine 2.15): OEE from declared production, P and Q unavailable read "—" on hover', () => {
    const card = oeeCard([kpi('oee', '0.812'), kpi('availability', '0.94'), kpi('performance', null, 'not_applicable'), kpi('quality', null, 'not_applicable')], 'OEE from declared production for Extruder1', undefined);
    expect(card.value).toMatch(/81\.2/);
    expect(card.caption).toMatch(/· A 94.* · P — · Q — · OEE from declared production for Extruder1$/);
  });

  it('OEE without a figure says why in the hover line', () => {
    const card = oeeCard([kpi('oee', null, 'no_slices')], null, undefined);
    expect(card.value).toBeNull();
    expect(card.caption).toContain('No approved plan covers these periods');
  });

  it('downtime: scheduled availability, unplanned downtime and stops with controllable, total and carry-in on hover', () => {
    const summary = [kpi('scheduled_availability', '0.942'), kpi('controllable_availability', '0.951'), kpi('downtime_unplanned', '66960'), kpi('downtime_total', '112320'), kpi('stop_count', '23'), kpi('carry_in_count', '2')];
    const [availability, unplanned, stops] = downtimeCards(summary, null, undefined);
    expect(availability.value).toMatch(/94\.2/);
    expect(availability.caption).toMatch(/^Run time ÷ scheduled time · controllable 95\.1/);
    expect(unplanned.caption).toMatch(/^Stops classed unplanned · .* total downtime$/);
    expect(stops.value).toBe('23');
    expect(stops.caption).toBe('Stop occurrences starting in the window · 2 carried in');
  });

  it('follow-up: overdue investigations and actions, overdue periods with the left-out periods on hover', () => {
    const [investigations, actions] = rcaCards({ open: 7, overdue: 2, overdueActions: 5, effectivenessPending: 3 });
    expect(investigations.value).toBe('2');
    expect(investigations.caption).toContain('7 open');
    expect(actions.caption).toContain('3 waiting for their effectiveness result');
    const periods = periodsCard({ overdueCount: 4, uncoveredPeriods: 1 });
    expect(periods.value).toBe('4');
    expect(periods.caption).toMatch(/^Periods past their approval deadline · 1 period without .* not counted$/);
  });
});
