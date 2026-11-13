import { describe, expect, it } from 'vitest';
import { dispositionReturn, returnPath, savedRowHref } from './disposition-route';

/** The 29 Oct day period of HDPE Extruder 1 (isolated test data). */
const PERIOD = { utcStart: '2026-10-28T20:30:00.000Z', utcEnd: '2026-10-29T20:30:00.000Z' };
const saved = (productionStart: string, productionEnd: string) => ({ id: 'd-new', productionStart, productionEnd });

describe('the way back from the disposition form (page 12 ruling 14)', () => {
  it('returns to Actuals & quality with the period page’s query, never the corrected disposition', () => {
    const ret = dispositionReturn('plan1', 'p1', '?keep=scope&supersedes=d-a');
    expect(ret).toEqual({ path: '/plans/plan1/periods/p1/actuals', query: 'keep=scope' });
    expect(returnPath(ret)).toBe('/plans/plan1/periods/p1/actuals?keep=scope');
    expect(returnPath(dispositionReturn('plan1', 'p1', '?supersedes=d-a'))).toBe('/plans/plan1/periods/p1/actuals');
  });

  it('lands on the saved row when its production interval overlaps the period', () => {
    const ret = dispositionReturn('plan1', 'p1', '?keep=scope');
    expect(savedRowHref(ret, saved('2026-10-29T04:30:00.000Z', '2026-10-29T08:30:00.000Z'), PERIOD)).toBe('/plans/plan1/periods/p1/actuals?keep=scope#disposition-d-new');
    expect(savedRowHref(ret, saved('2026-10-27T00:00:00.000Z', '2026-10-31T00:00:00.000Z'), PERIOD)).toMatch(/#disposition-d-new$/);
  });

  it('touching ends do not overlap (half-open), and an interval in another period has no anchor', () => {
    const ret = dispositionReturn('plan1', 'p1', '');
    expect(savedRowHref(ret, saved('2026-10-28T08:00:00.000Z', PERIOD.utcStart), PERIOD)).toBe('/plans/plan1/periods/p1/actuals');
    expect(savedRowHref(ret, saved(PERIOD.utcEnd, '2026-10-30T08:00:00.000Z'), PERIOD)).toBe('/plans/plan1/periods/p1/actuals');
    expect(savedRowHref(ret, saved('2026-10-26T08:00:00.000Z', '2026-10-26T12:00:00.000Z'), PERIOD)).toBe('/plans/plan1/periods/p1/actuals');
  });
});
