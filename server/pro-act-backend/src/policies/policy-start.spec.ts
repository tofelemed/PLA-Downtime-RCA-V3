import { EntityManager } from 'typeorm';
import { BackdateScope } from '../periods/policy-backdate.guard';
import { isPlantBeginning, PLANT_BEGINNING, policyStart } from './policy-start';

const NOW = new Date('2026-12-11T06:47:00Z');
const PLANT: BackdateScope = {
  tenantId: 'plant',
  kind: 'oee_policy',
  scopeKey: 'tenant',
  unitId: null,
};
const UNIT: BackdateScope = { ...PLANT, scopeKey: 'unit-1', unitId: 'unit-1' };

/** A manager over the scopes that have an approved version of the kind. */
function approvedIn(...scopes: string[]): EntityManager {
  const query = (sql: string, params: string[]) => {
    if (sql.includes('max("effective_from")'))
      return Promise.resolve([{ latest: null }]);
    if (!sql.includes('IN ($3,')) return Promise.resolve([]);
    const found = scopes.some((s) => s === params[2] || s === 'tenant');
    return Promise.resolve(found ? [{}] : []);
  };
  return { query } as unknown as EntityManager;
}

describe('policyStart: from when an approved version applies (owner, 11 Dec 2026)', () => {
  it("the plant's first approved version of a kind applies from the plant's beginning", async () => {
    const from = await policyStart(approvedIn(), PLANT, null, NOW);
    expect(from).toEqual(PLANT_BEGINNING);
    expect(isPlantBeginning(from)).toBe(true);
  });

  it('a later version applies from its approval only', async () => {
    expect(await policyStart(approvedIn('tenant'), PLANT, null, NOW)).toBe(NOW);
  });

  it("a unit's own first version waits for its approval when the plant has an approved version", async () => {
    expect(await policyStart(approvedIn('tenant'), UNIT, null, NOW)).toBe(NOW);
  });

  it("a unit's own first version applies from the beginning while the plant has no approved version", async () => {
    expect(await policyStart(approvedIn(), UNIT, null, NOW)).toEqual(
      PLANT_BEGINNING,
    );
  });

  it("a unit's second version applies from its approval", async () => {
    expect(await policyStart(approvedIn('unit-1'), UNIT, null, NOW)).toBe(NOW);
  });

  it('a commissioning backdate the author typed is kept, on a first version too', async () => {
    const effectiveFrom = new Date('2026-11-01T02:30:00Z');
    const backdate = { effectiveFrom, reason: 'commissioning' };
    expect(await policyStart(approvedIn(), PLANT, backdate, NOW)).toBe(
      effectiveFrom,
    );
  });
});
