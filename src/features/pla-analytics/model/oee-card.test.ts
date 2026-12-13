import { describe, expect, it } from 'vitest';
import type { To } from 'react-router-dom';
import type { KpiAggregateView, OeeReportView } from '@/api/v2/types/reports';
import { parseScope } from './analytics-scope';
import { oeeKpiCaption, oeeMetricOf, oeeTileDrills, oeeUnitLink, sharedReasonLine, singleRow } from './oee-card';

const SCOPE = parseScope(new URLSearchParams('from=2026-10-01T00:00:00.000Z&to=2026-10-08T00:00:00.000Z&window=W&units=u1'), 0);
const params = (to: To | null | undefined) => {
  const target = to as { pathname: string; search: string };
  return { pathname: target.pathname, query: new URLSearchParams(target.search) };
};
const kpi = (metric: string, value: string | null, reason: string | null = null): KpiAggregateView => ({ metric, value, numerator: null, denominator: null, unit: 'ratio', quality: value === null ? 'unavailable' : 'ok', reason, rows: 1, missing: 0 });
const report = (keys: string[]) => ({ policy: 'operational', label: 'OEE', groupBy: 'unit', total: [], groups: keys.map((key) => ({ key, label: null, metrics: [] })) }) as OeeReportView;

describe('OEE page card helpers (page 5, rulings 5–8)', () => {
  it('Availability and Performance drill to their loss events, Quality to the dispositions, OEE to its trend; the scope is kept', () => {
    const drills = oeeTileDrills(SCOPE, 'reconciled');
    const oee = params(drills.oee.to);
    expect(oee.pathname).toBe('/pla-analytics/trends');
    expect(oee.query.get('policy')).toBe('reconciled');
    expect(oee.query.get('units')).toBe('u1');
    const availability = params(drills.availability?.to);
    expect(drills.availability?.label).toBe('Loss events');
    expect(availability.pathname).toBe('/pla-analytics/losses');
    expect(availability.query.get('breakdown')).toBe('loss-events');
    expect(availability.query.get('oee')).toBe('availability');
    expect(availability.query.get('from')).toBe(SCOPE.from);
    expect(availability.query.get('units')).toBe('u1');
    expect(params(drills.performance?.to).query.get('oee')).toBe('performance');
    expect(drills.quality?.label).toBe('Dispositions');
    expect(params(drills.quality?.to).pathname).toBe('/pla-analytics/reconciliation');
    expect(params(drills.quality?.to).query.get('periods')).toBe('quality');
  });

  it('a unit opens its own loss events; a row without a key has no link', () => {
    const link = oeeUnitLink(SCOPE);
    const unit = params(link('u2'));
    expect(unit.query.get('units')).toBe('u2');
    expect(unit.query.get('breakdown')).toBe('loss-events');
    expect(link(null)).toBeNull();
  });

  it('the one row of a one-unit scope; null with none or several', () => {
    expect(singleRow(report(['u1']))?.key).toBe('u1');
    expect(singleRow(report([]))).toBeNull();
    expect(singleRow(report(['u1', 'u2']))).toBeNull();
    expect(singleRow(undefined)).toBeNull();
  });

  it('the shared reason is one sentence in the kpiText wording, only when all four share it', () => {
    const same = ['oee', 'availability', 'performance', 'quality'].map((metric) => kpi(metric, null, 'loss_basis_incomplete'));
    expect(sharedReasonLine(same)).toBe('Not available: loss basis incomplete.');
    expect(sharedReasonLine([kpi('oee', null, 'input_missing'), kpi('availability', null, 'no_scheduled_time')])).toBeNull();
    expect(sharedReasonLine([kpi('oee', '0.5'), kpi('availability', '0.5')])).toBeNull();
  });

  it('a KPI card\'s hover is its meaning, after the missing reason when there is one', () => {
    expect(oeeKpiCaption('operational', 'availability', null)).toMatch(/^Run time over scheduled time/);
    expect(oeeKpiCaption('reconciled', 'oee', 'Not available: loss basis incomplete')).toBe('Not available: loss basis incomplete · Good output over capacity, from the capacity ledger');
  });

  it('the reconciled tiles read the reconciled metrics', () => {
    expect(oeeMetricOf('operational', 'quality')).toBe('quality');
    expect(oeeMetricOf('reconciled', 'quality')).toBe('reconciled_quality');
  });
});
