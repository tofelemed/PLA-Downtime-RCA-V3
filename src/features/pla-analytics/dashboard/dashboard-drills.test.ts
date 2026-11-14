import { describe, expect, it } from 'vitest';
import { dashboardScope } from '../model/dashboard-scope';
import { dashboardDowntimeFilters, downtimeTileDrill, oeeTileDrill, overdueTileDrill, paretoDrills, planTileDrill, rcaTileDrill, workflowTileDrill } from './dashboard-drills';

const NOW = Date.parse('2026-11-13T09:30:00Z');
const PLANT = dashboardScope('30d', {}, NOW);
const UNIT = dashboardScope('3m', { unitId: 'u1' }, NOW);
const href = (to: unknown) => String(to);
const query = (to: unknown) => new URLSearchParams(href(to).split('?')[1]?.split('#')[0] ?? '');

describe('page 39 tile drills (ruling 8), each carrying "Approved only" (ruling 9)', () => {
  it('plan tiles: Plan, Actual and Below plan → the statement per day; Explained → losses; Not explained → Unaccounted periods', () => {
    for (const id of ['plan', 'actual', 'shortfall'] as const) {
      const drill = planTileDrill(PLANT, id);
      expect(drill.label).toBe('Per day');
      expect(href(drill.to)).toBe('/pla-analytics/statement?window=30d&approved=1#per-day');
    }
    expect(planTileDrill(PLANT, 'explained')).toEqual({ to: '/pla-analytics/losses?window=30d&approved=1', label: 'Loss breakdown' });
    expect(planTileDrill(PLANT, 'unexplained')).toEqual({ to: '/pla-analytics/reconciliation?periods=unaccounted&window=30d&approved=1', label: 'Reconciliation' });
  });

  it('a unit scope over 3 months carries its units and explicit bounds', () => {
    const params = query(planTileDrill(UNIT, 'plan').to);
    expect(params.get('units')).toBe('u1');
    expect(params.get('from')).toBe(UNIT.from);
    expect(params.get('to')).toBe(UNIT.to);
    expect(params.get('approved')).toBe('1');
  });

  it('OEE tiles → PLA › OEE', () => {
    expect(oeeTileDrill(PLANT)).toEqual({ to: '/pla-analytics/oee?window=30d&approved=1', label: 'OEE' });
  });

  it('downtime tiles → the stop records through page 13, classes kept', () => {
    expect(dashboardDowntimeFilters(UNIT)).toMatchObject({ unitIds: ['u1'], approvedOnly: true, scheduleClass: 'all' });
    expect(href(downtimeTileDrill(PLANT, 'downtime_total')?.to)).toBe('/downtime/stops?window=30d&approved=1');
    expect(query(downtimeTileDrill(PLANT, 'downtime_planned')?.to).get('class')).toBe('planned');
    expect(query(downtimeTileDrill(PLANT, 'downtime_unplanned')?.to).get('class')).toBe('unplanned');
    expect(downtimeTileDrill(PLANT, 'controllable_availability')?.label).toBe('Stop records');
    expect(downtimeTileDrill(PLANT, 'microstop_time')).toBeUndefined();
  });

  it('reconciliation: each state its period list; Overdue its card', () => {
    expect(query(workflowTileDrill(PLANT, 'draft').to).get('periods')).toBe('draft');
    // UI review 39.2: the list holds the tile's periods only (the month close coverage rule)
    expect(query(workflowTileDrill(PLANT, 'draft').to).get('covered')).toBe('1');
    expect(query(workflowTileDrill(UNIT, 'none').to).get('units')).toBe('u1');
    expect(href(overdueTileDrill(PLANT).to)).toBe('/pla-analytics/reconciliation?window=30d&approved=1#overdue');
  });

  it('RCA counts → their lists; Effectiveness pending → the actions waiting for their result', () => {
    expect(rcaTileDrill('open').to).toBe('/rca?open=true');
    expect(rcaTileDrill('overdueActions').to).toBe('/rca?tab=actions&mine=false&overdue=true');
    expect(rcaTileDrill('effectivenessPending').to).toBe('/rca?tab=actions&mine=false&effectiveness=pending');
  });

  it('Pareto: a reason → its stops; Not coded → the stops to code', () => {
    const items = paretoDrills(PLANT, [
      { key: 'r1', label: 'MECH · Gearbox', value: '10', share: null, cumulativeShare: null, periods: 1 },
      { key: null, label: null, value: '5', share: null, cumulativeShare: null, periods: 1 },
    ]);
    expect(items[0]).toMatchObject({ key: 'r1', label: 'MECH · Gearbox' });
    expect(query(items[0].to).get('reasons')).toBe('r1');
    expect(items[1]).toMatchObject({ key: 'not-coded', label: 'Not coded' });
    expect(query(items[1].to).get('coding')).toBe('uncoded');
  });
});
