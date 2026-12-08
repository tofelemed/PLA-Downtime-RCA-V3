import { EntityManager } from 'typeorm';
import { DECLARED_EVENTS_SQL } from '../../accounting/loss-event-rows';
import { CalculationRun } from '../../accounting/entities/calculation-run.entity';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import type { DatePeriod } from '../../periods/date-periods';
import {
  DeclaredEventRow,
  periodDeclaredEvent,
  revisionDeclaredTarget,
  RUN_DECLARED_EVENTS_SQL,
  runTarget,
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
  production_date: '2026-10-29',
  shift_name: null,
  start_time: DAY_START,
  end_time: DAY_END,
  created_at: new Date('2026-10-30T03:00:00Z'),
  declared_figures: { planned: 240, actual: 228.5, shortfall: 11.5, uom: 't' },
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

const planTotal = (targetQty: string | null, uom: string | null = 't') => ({
  ledger: 'plan' as const,
  targetQty,
  uom,
});

interface World {
  targetSource: 'plan' | 'declared';
  lossBasis: 'declared' | 'computed';
  /** the events the run's fingerprint names (RUN_DECLARED_EVENTS_SQL) */
  runEvents: DeclaredEventRow[];
  /** the live events (the engine's DECLARED_EVENTS_SQL) */
  liveEvents: DeclaredEventRow[];
}

const runOf = (world: World) =>
  ({
    id: 'run-1',
    lossBasis: world.lossBasis,
    policyVersions: [{ id: 'pol-1', kind: 'loss_accounting', version: 1 }],
    inputFingerprint: {
      eventRevisions: world.runEvents.map((e) => ({
        eventId: e.id,
        revisionId: null,
        rowVersion: 1,
      })),
    },
  }) as unknown as CalculationRun;

const periodRow = {
  id: PERIOD,
  local_date: '2026-10-29',
  shift_name: 'Day',
  grain: 'day',
  is_excluded: false,
  utc_start: DAY_START,
  utc_end: DAY_END,
};

/** A manager answering the run's policy, the run's events, the live events and the date's periods. */
function managerOf(world: World): { manager: EntityManager; query: jest.Mock } {
  const findOneBy = jest.fn((entity: unknown) =>
    Promise.resolve(
      entity === AccountingPolicy
        ? {
            id: 'pol-1',
            body: { lossBasis: 'declared', targetSource: world.targetSource },
          }
        : null,
    ),
  );
  const query = jest.fn((sql: string) => {
    if (sql === RUN_DECLARED_EVENTS_SQL)
      return Promise.resolve(world.runEvents);
    if (sql === DECLARED_EVENTS_SQL) return Promise.resolve(world.liveEvents);
    return Promise.resolve([periodRow]);
  });
  const manager = { findOneBy, query } as unknown as EntityManager;
  return { manager, query };
}

const declaredWorld = (over: Partial<World> = {}): World => ({
  targetSource: 'declared',
  lossBasis: 'declared',
  runEvents: [event()],
  liveEvents: [event()],
  ...over,
});

describe('the declared target of the shown revision of a period without a plan', () => {
  it('is the run’s stored plan-ledger target, the event the run read and its start; no live line when they agree', async () => {
    const world = declaredWorld();
    const { manager } = managerOf(world);
    await expect(
      revisionDeclaredTarget(manager, period(), {
        run: runOf(world),
        totals: [planTotal('240.00')],
      }),
    ).resolves.toEqual({
      value: '240',
      uom: 't',
      sourceTime: '2026-10-29T02:30:00.000Z',
      eventId: 'ev-1',
      grain: 'day',
      live: null,
    });
  });

  it('keeps the run’s figure when OT has since declared another one, and states the new one as `live`', async () => {
    const world = declaredWorld({
      liveEvents: [
        event({
          declared_figures: {
            planned: 250,
            actual: 230,
            shortfall: 20,
            uom: 't',
          },
        }),
      ],
    });
    const { manager } = managerOf(world);
    await expect(
      revisionDeclaredTarget(manager, period(), {
        run: runOf(world),
        totals: [planTotal('240')],
      }),
    ).resolves.toMatchObject({
      value: '240',
      live: { value: '250', uom: 't' },
    });
  });

  it('is null for a period with a plan or a revision without a run, without reading anything', async () => {
    const world = declaredWorld();
    const { manager, query } = managerOf(world);
    await expect(
      revisionDeclaredTarget(
        manager,
        period({ selectedPlanVersionId: 'pv-1' }),
        {
          run: runOf(world),
          totals: [],
        },
      ),
    ).resolves.toBeNull();
    await expect(
      revisionDeclaredTarget(manager, period(), { run: null, totals: [] }),
    ).resolves.toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it('is null when the run takes its target from the plan, or ran on the computed basis', async () => {
    for (const over of [
      { targetSource: 'plan', lossBasis: 'declared' },
      { targetSource: 'declared', lossBasis: 'computed' },
    ] as const) {
      const world = declaredWorld(over);
      const { manager } = managerOf(world);
      await expect(
        revisionDeclaredTarget(manager, period(), {
          run: runOf(world),
          totals: [planTotal('240')],
        }),
      ).resolves.toBeNull();
    }
  });

  it('a run without a planned figure gives null, never 0', () => {
    expect(runTarget([planTotal(null)])).toEqual({ value: null, uom: 't' });
    expect(runTarget([])).toEqual({ value: null, uom: null });
    expect(runTarget([planTotal('100'), planTotal('140')])).toEqual({
      value: '240',
      uom: 't',
    });
  });

  it('takes the first event matched to the period in the engine’s order (start, recorded, id)', () => {
    const shiftEvent = event({
      id: 'ev-shift',
      shift_name: 'A',
      end_time: new Date('2026-10-29T10:30:00Z'),
    });
    const otherDay = event({ id: 'ev-other', production_date: '2026-10-28' });
    const later = event({
      id: 'ev-0',
      created_at: new Date('2026-10-31T00:00:00Z'),
    });
    expect(
      periodDeclaredEvent(
        PERIOD,
        [
          otherDay,
          shiftEvent,
          later,
          event({ id: 'ev-2' }),
          event({ id: 'ev-3' }),
        ],
        [dayPeriod],
      )?.id,
    ).toBe('ev-2');
    expect(
      periodDeclaredEvent(PERIOD, [otherDay, shiftEvent], [dayPeriod]),
    ).toBeNull();
  });

  it('reads the live figure with the engine’s own query: superseded, retracted and other kinds are left out', () => {
    expect(DECLARED_EVENTS_SQL).toContain(`e."retracted_at" IS NULL`);
    expect(DECLARED_EVENTS_SQL).toContain(
      `e."physical_state" IN ('open', 'closed')`,
    );
    expect(DECLARED_EVENTS_SQL).toContain(
      `e."physical_type" = 'production_loss'`,
    );
  });

  it('a superseded split parent (same start, recorded earlier) is not the live figure', async () => {
    // the engine's query returns only live rows: the parent never reaches the choice, the child's figure is the live one
    const parent = event({
      id: 'ev-parent',
      created_at: new Date('2026-10-29T03:00:00Z'),
      declared_figures: { planned: 300, shortfall: 1, uom: 't' },
    });
    const child = event({ id: 'ev-child' });
    const world = declaredWorld({
      runEvents: [parent, child],
      liveEvents: [child],
    });
    const { manager, query } = managerOf(world);
    const view = await revisionDeclaredTarget(manager, period(), {
      run: runOf(world),
      totals: [planTotal('240')],
    });
    expect(query).toHaveBeenCalledWith(DECLARED_EVENTS_SQL, [
      'tenant-1',
      'unit-1',
      '2026-10-29',
    ]);
    expect(view?.live).toBeNull();
  });
});
