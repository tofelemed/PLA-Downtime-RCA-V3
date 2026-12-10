import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { PlanPeriod } from './entities/plan-period.entity';
import {
  assertPeriodsHaveTargets,
  TargetCheckVersion,
} from './plan-target-check';

const START = new Date('2026-10-01T02:30:00.000Z');
const GAP = { sliceId: 'slice-b', utcStart: START };

interface World {
  policy?: Record<string, unknown>;
  gaps?: Array<{ sliceId: string; utcStart: Date }>;
}

function managerOf(world: World): EntityManager {
  return {
    query: () => Promise.resolve(world.policy ? [{ body: world.policy }] : []),
    find: (entity: unknown) =>
      Promise.resolve(
        entity === PlanPeriod
          ? (world.gaps ?? [])
          : [{ id: 'slice-a' }, { id: 'slice-b' }],
      ),
  } as unknown as EntityManager;
}

const version = (
  manualTargets: TargetCheckVersion['manualTargets'] = null,
): TargetCheckVersion => ({
  id: 'v1',
  tenantId: 't1',
  unitId: 'u1',
  manualTargets,
});

const check = (world: World, v = version()) =>
  assertPeriodsHaveTargets(managerOf(world), v).then(
    () => null,
    (e: unknown) => e,
  );

describe('assertPeriodsHaveTargets (S2, owner 10 Dec 2026)', () => {
  it('refuses a scheduled period without a planning rate and target (computed basis)', async () => {
    const error = await check({
      policy: { lossBasis: 'computed', targetSource: 'plan' },
      gaps: [GAP],
    });
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'PERIODS_WITHOUT_TARGET',
      },
    );
  });

  it('skips the check while the plant books declared targets (declared basis, declared target source)', async () => {
    const policy = { lossBasis: 'declared', targetSource: 'declared' };
    expect(await check({ policy, gaps: [GAP] })).toBeNull();
  });

  it('still checks a declared basis that reads the plan target', async () => {
    const policy = { lossBasis: 'declared', targetSource: 'plan' };
    expect(await check({ policy, gaps: [GAP] })).toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('exempts a period whose zero target a planner entered (manual target of that slice and leaf)', async () => {
    const manual = version([
      { slicePosition: 1, utcStart: START.toISOString(), target: '0' },
    ]);
    expect(await check({ gaps: [GAP] }, manual)).toBeNull();
  });

  it('a manual target of another slice or leaf does not exempt the gap', async () => {
    const otherSlice = version([
      { slicePosition: 0, utcStart: START.toISOString(), target: '0' },
    ]);
    expect(await check({ gaps: [GAP] }, otherSlice)).toBeInstanceOf(
      UnprocessableEntityException,
    );
    const otherLeaf = version([
      { slicePosition: 1, utcStart: '2026-10-01T10:30:00.000Z', target: '0' },
    ]);
    expect(await check({ gaps: [GAP] }, otherLeaf)).toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('passes with no gap and no policy', async () => {
    expect(await check({})).toBeNull();
  });
});
