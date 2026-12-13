import { describe, expect, it } from 'vitest';
import type { LossStatementRowView, LossStatementView } from '@/api/v2/types/loss-statement';
import { dayParentOf, isPlantDate, periodMatrixRows, statementDayHref, statementDaysHref, statementParentHref } from './statement-day';

const statement = (patch: Partial<LossStatementView> = {}): LossStatementView => ({
  planned: '80', actual: '70', shortfall: '10', availability: '6', performance: '2', quality: '1',
  transitionWithinStandard: '0', transitionOverStandard: '0', idleNoDemand: '0', unaccountedClassified: '0',
  grossAttributed: '9', recovery: '1', recoveryVerified: true, netAccounted: '8', toleranceAdjustment: '0', unaccounted: '2',
  uom: 't', revisionState: 'provisional', ...patch,
});

const period = (periodId: string, s: LossStatementView | null): LossStatementRowView => ({
  periodId, planId: null, unitId: 'u1', unitName: null, localDate: '2026-10-29', shiftName: 'A', grain: 'shift', basis: null, revisionState: null, statement: s,
});

describe('statement day model (owner 13 Dec 2026)', () => {
  it('the day link keeps the scope, writes units and revision, and drops the page-only focus; the parent link returns', () => {
    const href = statementDayHref('2026-10-29', '?window=30d&focus=p-1&approved=0', { unitIds: ['u2', 'u1'], approvedOnly: true });
    expect(href).toBe('/pla-analytics/statement/day/2026-10-29?window=30d&approved=1&units=u1%2Cu2');
    expect(statementDayHref('2026-10-29', '', { unitIds: [], approvedOnly: false })).toBe('/pla-analytics/statement/day/2026-10-29');
    expect(statementParentHref('?units=u1&focus=p-1')).toBe('/pla-analytics/statement?units=u1');
  });

  it('All days keeps the scope; a day opened from it carries back=days, so its parent is Per day (never passed further)', () => {
    expect(statementDaysHref('?window=30d&focus=p-1', { unitIds: ['u1'], approvedOnly: false })).toBe('/pla-analytics/statement/days?window=30d&units=u1');
    const day = statementDayHref('2026-10-29', '?window=30d', { unitIds: ['u1'], approvedOnly: false }, true);
    expect(day).toBe('/pla-analytics/statement/day/2026-10-29?window=30d&units=u1&back=days');
    const search = day.slice(day.indexOf('?'));
    expect(dayParentOf(search)).toEqual({ to: '/pla-analytics/statement/days?window=30d&units=u1', label: 'Per day' });
    expect(dayParentOf('?window=30d&units=u1')).toEqual({ to: '/pla-analytics/statement?window=30d&units=u1', label: 'Accounting statement' });
    expect(statementParentHref(search)).toBe('/pla-analytics/statement?window=30d&units=u1');
  });

  it('reads production dates only', () => {
    expect(isPlantDate('2026-10-29')).toBe(true);
    expect(isPlantDate('yesterday')).toBe(false);
    expect(isPlantDate(undefined)).toBe(false);
  });

  it('by-period rows: owner order, an optional row when any period shows it, recovery wording when the periods differ', () => {
    const rows = periodMatrixRows([period('a', statement()), period('b', statement({ toleranceAdjustment: '0.5', recoveryVerified: false })), period('c', null)]);
    expect(rows.map((row) => row.key)).toEqual([
      'planned', 'actual', 'shortfall', 'availability', 'performance', 'quality', 'grossAttributed', 'recovery', 'netAccounted', 'toleranceAdjustment', 'unaccounted',
    ]);
    expect(rows.find((row) => row.key === 'recovery')).toMatchObject({ label: 'Recovery (partly unverified)', negative: true });
    expect(rows.filter((row) => row.total).map((row) => row.key)).toEqual(['grossAttributed', 'netAccounted']);
  });
});
