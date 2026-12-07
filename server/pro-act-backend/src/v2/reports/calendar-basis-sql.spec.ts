import { EntityManager } from 'typeorm';
import { OEE_POLICY_DEFAULT } from '../../periods/engine-policy-bodies';
import { loadCalendarPolicies } from './calendar-basis-sql';

/** An EntityManager double whose every query answers `rows` (the bulk in-force lookup, keyed by `ord`). */
function managerDouble(options: { rows: unknown[] }): EntityManager {
  return {
    query: () => Promise.resolve(options.rows),
  } as unknown as EntityManager;
}

describe('loadCalendarPolicies (owner N4: no code default)', () => {
  it('a unit with no approved oee_policy is 422 POLICY_NOT_APPROVED naming it, never the D04 defaults', async () => {
    const manager = managerDouble({
      rows: [{ ord: 1, body: OEE_POLICY_DEFAULT }],
    }); // u1 has a version, u2 none
    await expect(
      loadCalendarPolicies(manager, {
        tenantId: 't',
        unitIds: ['u1', 'u2'],
        at: new Date(),
      }),
    ).rejects.toMatchObject({
      response: {
        code: 'POLICY_NOT_APPROVED',
        details: { kind: 'oee_policy', unitId: 'u2' },
      },
    });
  });

  it('an approved oee_policy gives its micro-stop rule and overlap sharing, as today', async () => {
    const body = {
      ...OEE_POLICY_DEFAULT,
      microStopSeconds: 120,
      overlapAllocation: 'first_out',
    };
    expect(
      await loadCalendarPolicies(managerDouble({ rows: [{ ord: 1, body }] }), {
        tenantId: 't',
        unitIds: ['u1'],
        at: new Date(),
      }),
    ).toEqual([
      {
        unitId: 'u1',
        policy: {
          microStopSeconds: 120,
          microStopSecondsByAssetClass:
            OEE_POLICY_DEFAULT.microStopSecondsByAssetClass,
          tripReasonCodes: OEE_POLICY_DEFAULT.tripReasonCodes,
          overlapAllocation: 'first_out',
        },
      },
    ]);
  });
});
