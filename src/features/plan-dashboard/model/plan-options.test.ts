import { describe, expect, it } from 'vitest';
import type { PlanView } from '@/api/v2/types/plans';
import { planNeighbours, planOptionLabel, planSwitchHref } from './plan-options';

const plan = (id: string, unitId: string, validFrom: string) => ({ id, name: `Plan ${id}`, version: { unitId, validFrom } }) as unknown as PlanView;

const PLANS = [plan('p2', 'u1', '2026-10-18T02:30:00.000Z'), plan('x', 'u2', '2026-10-17T12:00:00.000Z'), plan('p0', 'u1', '2026-10-16T02:30:00.000Z'), plan('p1', 'u1', '2026-10-17T02:30:00.000Z')];

/** Page 9 rulings 3 and 4: the plan selector's option text, the ‹ newer / › older plan of the unit, the switch link. */
describe('plan options', () => {
  it('names a plan by its name, adding the unit only when the plant has several units', () => {
    expect(planOptionLabel({ name: 'Extruder1 HD5502 — 17 Oct 2026' }, 'HDPE Extruder 1', false)).toBe('Extruder1 HD5502 — 17 Oct 2026');
    expect(planOptionLabel({ name: 'Extruder1 HD5502 — 17 Oct 2026' }, 'HDPE Extruder 1', true)).toBe('Extruder1 HD5502 — 17 Oct 2026 · HDPE Extruder 1');
  });

  it('steps to the plans of the same unit by window start, never to another unit', () => {
    const near = planNeighbours(PLANS, 'p1');
    expect(near.newer?.id).toBe('p2');
    expect(near.older?.id).toBe('p0');
    expect(near.newerReason).toBeNull();
    expect(near.olderReason).toBeNull();
  });

  it('says why a step is not possible at either end', () => {
    expect(planNeighbours(PLANS, 'p2')).toMatchObject({ newer: null, newerReason: 'No newer plan for this unit', older: { id: 'p1' }, olderReason: null });
    expect(planNeighbours(PLANS, 'p0')).toMatchObject({ older: null, olderReason: 'No older plan for this unit', newer: { id: 'p1' } });
    expect(planNeighbours(PLANS, 'x')).toMatchObject({ newer: null, older: null, newerReason: 'No newer plan for this unit', olderReason: 'No older plan for this unit' });
  });

  it('a plan not among the loaded ones has no neighbours yet', () => {
    expect(planNeighbours(PLANS, 'missing')).toMatchObject({ newer: null, older: null });
    expect(planNeighbours([], 'p1')).toMatchObject({ newer: null, older: null });
  });

  it('a switch keeps the workflow, Unaccounted and revision filters and drops the date and the tab', () => {
    expect(planSwitchHref('p2', new URLSearchParams('date=2026-10-17&state=draft&tab=plan&residual=above&view=approved'))).toBe('/plans/p2?state=draft&residual=above&view=approved');
    expect(planSwitchHref('p2', '?date=2026-10-17&tab=plan')).toBe('/plans/p2');
    expect(planSwitchHref('p2', '')).toBe('/plans/p2');
  });
});
