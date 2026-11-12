import { describe, expect, it } from 'vitest';
import type { LossValueReportView } from '@/api/v2/types/period-overview';
import { parseScope } from './analytics-scope';
import { economicComponentLink, markProvisional, QUALITY_PARTS, valuationViewLabel, valueUnitLink, withValuationMark } from './valuation-card';

const SCOPE = parseScope(new URLSearchParams('from=2026-10-11T00:00:00.000Z&to=2026-11-10T00:00:00.000Z&window=W&units=u1,u2&approved=1&oee=performance'), 0);
const searchOf = (to: unknown) => new URLSearchParams((to as { search: string }).search);
const pathOf = (to: unknown) => (to as { pathname: string }).pathname;
const report = (valuationStatus: LossValueReportView['valuationStatus']) => ({ valuationStatus });

describe('page 7 valuation card helpers (rulings 9, 11, 12)', () => {
  it('unit link keeps the scope and names the unit', () => {
    const to = valueUnitLink(SCOPE)('u1');
    expect(pathOf(to)).toBe('/pla-analytics/losses');
    const search = searchOf(to);
    expect(search.get('breakdown')).toBe('loss-events');
    expect(search.get('units')).toBe('u1');
    expect(search.get('from')).toBe(SCOPE.from);
    expect(search.get('to')).toBe(SCOPE.to);
    expect(search.get('approved')).toBe('1');
    expect(search.get('oee')).toBeNull();
  });

  it('quality parts lead to the dispositions', () => {
    expect(QUALITY_PARTS).toHaveLength(10);
    for (const key of QUALITY_PARTS) {
      const to = economicComponentLink(SCOPE)(key);
      expect(pathOf(to)).toBe('/pla-analytics/reconciliation');
      expect(searchOf(to).get('periods')).toBe('quality');
    }
  });

  it('lost contribution leads to all loss events', () => {
    const search = searchOf(economicComponentLink(SCOPE)('lost_contribution'));
    expect(search.get('breakdown')).toBe('loss-events');
    expect(search.get('units')).toBe('u1,u2');
    expect(search.get('oee')).toBeNull();
  });

  it('not broken down, not valued and unknown keys have no link', () => {
    for (const key of ['not_broken_down', 'unvalued', 'something_new']) expect(economicComponentLink(SCOPE)(key)).toBeNull();
  });

  it('provisional follows draft periods only', () => {
    expect(markProvisional(report('approved'))).toBe(false);
    expect(markProvisional(report('provisional'))).toBe(true);
    expect(markProvisional(undefined)).toBe(false);
    expect(withValuationMark({ data: report('approved'), isProvisional: true, asOf: 'x' })).toEqual({ data: report('approved'), isProvisional: false, asOf: 'x' });
    expect(withValuationMark(undefined)).toBeUndefined();
  });

  it('view label from the band options', () => {
    expect(valuationViewLabel('margin')).toBe('Contribution margin');
    expect(valuationViewLabel('standard_cost')).toBe('Standard cost');
    expect(valuationViewLabel('economic_impact')).toBe('Economic impact components');
  });
});
