import { describe, expect, it } from 'vitest';
import { localizeNumber } from '@/lib/dates';
import { noPlanForAll, oneUnitScope, overdueTitle, rowsUnit, windowCrossesYear } from './reconciliation-card';

describe('reconciliation card helpers (page 6)', () => {
  it('the Overdue title holds the count and, when the list is cut, how many are listed (ruling 5)', () => {
    expect(overdueTitle(38, 38)).toBe('Overdue (38)');
    expect(overdueTitle(0, 0)).toBe('Overdue (0)');
    expect(overdueTitle(120, 50)).toBe('Overdue (120, the 50 oldest)');
    expect(overdueTitle(1200, 50, (value) => localizeNumber(value.toLocaleString('en-US'), 'persian'))).toBe('Overdue (۱٬۲۰۰, the ۵۰ oldest)');
  });

  it('no plan for all: only when there are rows and none has a plan (ruling 10)', () => {
    expect(noPlanForAll([])).toBe(false);
    expect(noPlanForAll([{ planId: null }, { planId: null }])).toBe(true);
    expect(noPlanForAll([{ planId: null }, { planId: 'plan-a' }])).toBe(false);
  });

  it('one unit in scope: one chosen, or the plant has one (ruling 11)', () => {
    expect(oneUnitScope({ unitIds: ['u1'] }, [])).toBe(true);
    expect(oneUnitScope({ unitIds: [] }, [{ id: 'u1' }])).toBe(true);
    expect(oneUnitScope({ unitIds: [] }, [{ id: 'u1' }, { id: 'u2' }])).toBe(false);
    expect(oneUnitScope({ unitIds: ['u1', 'u2'] }, [{ id: 'u1' }, { id: 'u2' }])).toBe(false);
  });

  it('the unit every listed row shares is named once while the band does not fix one (UI review X6)', () => {
    const rows = [{ unitId: 'u1' }, { unitId: 'u1' }];
    const unitOf = (row: { unitId: string }) => row.unitId;
    expect(rowsUnit({ unitIds: [] }, ['u1', 'u2'], rows, unitOf)).toBe('u1');
    expect(rowsUnit({ unitIds: [] }, ['u1', 'u2'], [...rows, { unitId: 'u2' }], unitOf)).toBeNull();
    // the band already names the one unit (one chosen, or the plant has one): nothing to add
    expect(rowsUnit({ unitIds: ['u1'] }, ['u1', 'u2'], rows, unitOf)).toBeNull();
    expect(rowsUnit({ unitIds: [] }, ['u1'], rows, unitOf)).toBeNull();
    expect(rowsUnit({ unitIds: [] }, ['u1', 'u2'], [], unitOf)).toBeNull();
  });

  it('the window crosses a year when its start and end fall in different years (ruling 12)', () => {
    expect(windowCrossesYear({ from: '2025-12-20T02:30:00.000Z', to: '2026-01-10T02:30:00.000Z' })).toBe(true);
    expect(windowCrossesYear({ from: '2026-10-11T02:30:00.000Z', to: '2026-11-10T02:30:00.000Z' })).toBe(false);
  });
});
