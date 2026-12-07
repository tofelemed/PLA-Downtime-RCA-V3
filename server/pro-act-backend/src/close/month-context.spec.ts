import { EntityManager } from 'typeorm';
import { PlantClock } from '../domain/time/plant-clock';
import { HDPE_06 } from '../../test/fixtures/time/hdpe-clock';
import { bucketOf } from '../v2/pla-reports/reconciliation-trend';
import { PeriodState } from '../v2/period-overview/period-states';
import { monthCloseDefault } from '../domain/close/month-close-policy';
import { loadMonthContext, MonthSelector } from './month-context';
import { WorkflowPoliciesService } from './workflow-policies.service';

const TENANT = 'tenant-hdpe';

interface Plant {
  weekendDays: number[];
  calendarSystem: 'persian' | 'gregorian';
  /** published site calendar from 06:00 (HDPE); false = none published */
  calendar?: boolean;
  /** the month's stored month_closes row, if it was acted on */
  row?: Record<string, unknown>;
}

const DAY_START_06 = {
  id: 'cv-hdpe-1',
  version: 1,
  effectiveFrom: '2026-01-01',
  effectiveTo: null,
  dayStart: '06:00',
};

/** A manager answering the plant row, its day starts, the default site and no holidays; counts the plant reads. */
function managerOf(plant: Plant) {
  const reads = { plant: 0 };
  const chain = {
    where: () => chain,
    andWhere: () => chain,
    getMany: () => Promise.resolve([]),
  };
  const query = (sql: string): Promise<unknown[]> => {
    if (sql.includes('FROM "tenants"')) {
      reads.plant += 1;
      return Promise.resolve([
        {
          timezone: 'Asia/Tehran',
          week_start: 'saturday',
          weekend_days: plant.weekendDays,
          calendar_system: plant.calendarSystem,
        },
      ]);
    }
    if (sql.includes('FROM "calendar_versions" v'))
      return Promise.resolve(plant.calendar === false ? [] : [DAY_START_06]);
    if (sql.includes('FROM "sites" s'))
      return Promise.resolve([{ id: 'site-1', timezone: 'Asia/Tehran' }]);
    return Promise.resolve([]);
  };
  const manager = {
    query,
    findOneBy: () => Promise.resolve(plant.row ?? null),
    getRepository: () => ({ createQueryBuilder: () => chain }),
  };
  return { manager: manager as unknown as EntityManager, reads };
}

/** The `month_close` version in force: the pilot body, plus whatever legacy keys a stored body carries. */
function policiesOf(body: Record<string, unknown> = {}) {
  const policy = { ...monthCloseDefault(), ...body };
  const inForce = { policy, id: 'pol-1', version: 1 };
  return {
    monthClose: () => Promise.resolve(inForce),
    monthCloseVersion: () => Promise.resolve(inForce),
  } as unknown as WorkflowPoliciesService;
}

async function context(
  plant: Plant,
  selector: MonthSelector,
  options: { now?: Date; body?: Record<string, unknown> } = {},
) {
  const { manager, reads } = managerOf(plant);
  const result = await loadMonthContext(manager, policiesOf(options.body), {
    tenantId: TENANT,
    selector,
    now: options.now ?? new Date('2026-12-07T08:00:00Z'),
  });
  return { result, reads };
}

const persian = (weekendDays: number[]): Plant => ({
  weekendDays,
  calendarSystem: 'persian',
});
const ABAN_1405 = { key: '1405-08' };

describe('month context follows the plant settings (Task 1.6, A25)', () => {
  it('changing the plant weekend moves the close deadlines of Aban 1405; the clock is read once', async () => {
    const thuFri = await context(persian([4, 5]), ABAN_1405);
    expect(thuFri.result.deadlines).toEqual({
      quantitiesDue: '2026-11-24',
      financeDue: '2026-11-28',
    });
    expect(thuFri.reads.plant).toBe(1);
    const satSun = await context(persian([6, 7]), ABAN_1405);
    expect(satSun.result.deadlines.quantitiesDue).toBe('2026-11-25');
  });

  it('reports and month close use the same month: 2026-11-03 is 1405-08 in both', async () => {
    const clock = new PlantClock(HDPE_06);
    const state = {
      period: { id: 'p1', localDate: '2026-11-03', shiftName: 'Day' },
    } as unknown as PeriodState;
    expect(bucketOf(state, 'month', clock)).toBe('1405-08');
    const now = new Date('2026-11-03T08:00:00Z');
    const { result } = await context(persian([4, 5]), 'current', { now });
    expect(result.month.key).toBe('1405-08');
  });

  it('a stored month_close body with financialCalendar gregorian and weekendDays [6,7] no longer overrides the plant settings', async () => {
    const body = { financialCalendar: 'gregorian', weekendDays: [6, 7] };
    const now = new Date('2026-11-03T08:00:00Z');
    const current = await context(persian([4, 5]), 'current', { now, body });
    expect(current.result.month.key).toBe('1405-08');
    const aban = await context(persian([4, 5]), ABAN_1405, { body });
    expect(aban.result.deadlines.quantitiesDue).toBe('2026-11-24');
  });

  it('a Gregorian plant closes calendar months', async () => {
    const plant: Plant = { weekendDays: [6, 7], calendarSystem: 'gregorian' };
    const { result } = await context(plant, { key: '2026-10' });
    expect(result.month).toMatchObject({
      calendar: 'gregorian',
      firstDate: '2026-10-01',
    });
    expect(result.deadlines.quantitiesDue).toBe('2026-11-04');
  });
});

describe('the current month is the month of the production day (Task 1.7, T14)', () => {
  it('03:00 local on 1 Azar 1405 (22 Nov) is production day 21 Nov: still Aban', async () => {
    const now = new Date('2026-11-21T23:30:00Z');
    const { result } = await context(persian([4, 5]), 'current', { now });
    expect(result.month.key).toBe('1405-08');
  });

  it('06:00 local on 1 Azar starts Azar', async () => {
    const now = new Date('2026-11-22T02:30:00Z');
    const { result } = await context(persian([4, 5]), 'current', { now });
    expect(result.month.key).toBe('1405-09');
  });

  it('without a published calendar the current month cannot be named (NO_PUBLISHED_CALENDAR)', async () => {
    const plant: Plant = { ...persian([4, 5]), calendar: false };
    await expect(context(plant, 'current')).rejects.toMatchObject({
      code: 'NO_PUBLISHED_CALENDAR',
    });
  });
});

describe('a month close row keeps the weekend days it was created under (1.9 review fix)', () => {
  const abanRow = (weekendDays: number[] | null) => ({
    calendar: 'persian',
    monthKey: '1405-08',
    firstDate: '2026-10-23',
    endDate: '2026-11-22',
    policyId: 'pol-1',
    weekendDays,
  });

  it('a later weekend edit does not move the deadlines of a month already acted on', async () => {
    const plant = { ...persian([6, 7]), row: abanRow([4, 5]) };
    const { result } = await context(plant, ABAN_1405);
    expect(result.calendar.working.weekendDays).toEqual([4, 5]);
    expect(result.deadlines.quantitiesDue).toBe('2026-11-24');
  });

  it('a row without a snapshot counts on the plant setting', async () => {
    const plant = { ...persian([6, 7]), row: abanRow(null) };
    const { result } = await context(plant, ABAN_1405);
    expect(result.calendar.working.weekendDays).toEqual([6, 7]);
    expect(result.deadlines.quantitiesDue).toBe('2026-11-25');
  });
});
