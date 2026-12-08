import { EntityManager } from 'typeorm';
import { CalculationRun } from '../../accounting/entities/calculation-run.entity';
import { AccountingRevision } from '../../accounting/entities/accounting-revision.entity';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import type { DatePeriod } from '../../periods/date-periods';
import {
  DeclaredEventRow,
  periodDeclaredEvent,
  periodDeclaredTarget,
} from './period-declared-target';

const DAY_START = new Date('2026-10-29T02:30:00Z');
const DAY_END = new Date('2026-10-30T02:30:00Z');
const PERIOD = 'c1adfd56-08f3-4002-9734-b697909d7bc3';

const dayPeriod: DatePeriod = {
  id: PERIOD,
  localDate: '2026-10-29',
  shiftName: 'Day',
  grain: 'day',
  isExcluded: false,
  window: { start: DAY_START, end: DAY_END },
};

const event = (over: Partial<DeclaredEventRow> = {}): DeclaredEventRow => ({
  id: 'ev-1',
  productionDate: '2026-10-29',
  shiftName: null,
  startTime: DAY_START,
  endTime: DAY_END,
  declaredFigures: { planned: 240, actual: 228.5, shortfall: 11.5, uom: 't' },
  ...over,
});

const period = (over: Partial<ProductionPeriod> = {}): ProductionPeriod =>
  ({
    id: PERIOD,
    tenantId: 'tenant-1',
    unitId: 'unit-1',
    localDate: '2026-10-29',
    grain: 'day',
    selectedPlanVersionId: null,
    ...over,
  }) as ProductionPeriod;

interface World {
  targetSource: 'plan' | 'declared';
  lossBasis: 'declared' | 'computed';
  events: DeclaredEventRow[];
}

/** A manager answering the latest revision, its run, the run's policy, then the events and the date's periods. */
function managerOf(world: World): {
  manager: EntityManager;
  findOne: jest.Mock;
  query: jest.Mock;
} {
  const findOne = jest.fn(() =>
    Promise.resolve({ id: 'rev-1', currentRunId: 'run-1' }),
  );
  const findOneBy = jest.fn((entity: unknown) => {
    if (entity === CalculationRun) {
      return Promise.resolve({
        id: 'run-1',
        lossBasis: world.lossBasis,
        policyVersions: [{ id: 'pol-1', kind: 'loss_accounting', version: 1 }],
      });
    }
    if (entity === AccountingPolicy) {
      return Promise.resolve({
        id: 'pol-1',
        body: { lossBasis: 'declared', targetSource: world.targetSource },
      });
    }
    return Promise.resolve(null);
  });
  const query = jest.fn((sql: string) =>
    Promise.resolve(
      sql.includes('"production_events"')
        ? world.events
        : [
            {
              id: PERIOD,
              local_date: '2026-10-29',
              shift_name: 'Day',
              grain: 'day',
              is_excluded: false,
              utc_start: DAY_START,
              utc_end: DAY_END,
            },
          ],
    ),
  );
  const manager = { findOne, findOneBy, query } as unknown as EntityManager;
  return { manager, findOne, query };
}

describe('the declared target of a period without a plan (owner, 8 Dec 2026)', () => {
  it('is the OT planned figure, its unit and the instant the source declared it for', async () => {
    const { manager, findOne } = managerOf({
      targetSource: 'declared',
      lossBasis: 'declared',
      events: [event()],
    });
    await expect(periodDeclaredTarget(manager, period())).resolves.toEqual({
      value: '240',
      uom: 't',
      sourceTime: '2026-10-29T02:30:00.000Z',
      eventId: 'ev-1',
      grain: 'day',
    });
    expect(findOne).toHaveBeenCalledWith(AccountingRevision, expect.anything());
  });

  it('is null for a period with a plan, without reading anything', async () => {
    const { manager, query } = managerOf({
      targetSource: 'declared',
      lossBasis: 'declared',
      events: [event()],
    });
    await expect(
      periodDeclaredTarget(manager, period({ selectedPlanVersionId: 'pv-1' })),
    ).resolves.toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it('is null when the run takes its target from the plan, or ran on the computed basis', async () => {
    for (const world of [
      { targetSource: 'plan', lossBasis: 'declared' },
      { targetSource: 'declared', lossBasis: 'computed' },
    ] as const) {
      const { manager } = managerOf({ ...world, events: [event()] });
      await expect(periodDeclaredTarget(manager, period())).resolves.toBeNull();
    }
  });

  it('a planned figure the source left out is null, never 0', async () => {
    const { manager } = managerOf({
      targetSource: 'declared',
      lossBasis: 'declared',
      events: [
        event({ declaredFigures: { planned: null, shortfall: 4, uom: 't' } }),
      ],
    });
    await expect(
      periodDeclaredTarget(manager, period()),
    ).resolves.toMatchObject({
      value: null,
      uom: 't',
    });
  });

  it('takes the first event matched to the period in the engine’s order; another date’s or grain’s is not it', () => {
    const shiftEvent = event({
      id: 'ev-shift',
      shiftName: 'A',
      endTime: new Date('2026-10-29T10:30:00Z'),
    });
    const otherDay = event({ id: 'ev-other', productionDate: '2026-10-28' });
    expect(
      periodDeclaredEvent(
        PERIOD,
        [otherDay, shiftEvent, event({ id: 'ev-2' }), event({ id: 'ev-3' })],
        [dayPeriod],
      )?.id,
    ).toBe('ev-2');
    expect(
      periodDeclaredEvent(PERIOD, [otherDay, shiftEvent], [dayPeriod]),
    ).toBeNull();
  });
});
