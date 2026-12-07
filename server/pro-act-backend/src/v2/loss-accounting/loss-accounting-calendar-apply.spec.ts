import { EntityManager, Repository } from 'typeorm';
import { CalendarPublishService } from '../../calendar/calendar-publish.service';
import { CalendarVersionsService } from '../../calendar/calendar-versions.service';
import { CalendarVersion } from '../../calendar/entities/calendar-version.entity';
import { SitesService } from '../../calendar/sites.service';
import { RequestContext } from '../../common/context/request-context';
import { PeriodMaterializerService } from '../../periods/period-materializer.service';
import {
  DailyCalendarPlan,
  LossAccountingCalendarService,
} from './loss-accounting-calendar.service';

const calls: string[] = [];
const record =
  <T>(name: string, value: T) =>
  (): Promise<T> => {
    calls.push(name);
    return Promise.resolve(value);
  };

jest.mock('../../calendar/day-start-guards', () => ({
  ...jest.requireActual<object>('../../calendar/day-start-guards'),
  lockPlantCalendars: jest.fn(() => record('plant lock', undefined)()),
}));

jest.mock('./loss-accounting-switch', () => ({
  ...jest.requireActual<object>('./loss-accounting-switch'),
  cutPeriods: jest.fn(() =>
    record('cut periods', { retired: 0, clippedPeriods: 0 })(),
  ),
  cutInstances: jest.fn(() => record('cut instances', undefined)()),
}));

jest.mock('./loss-accounting-period-retirement', () => ({
  ...jest.requireActual<object>('./loss-accounting-period-retirement'),
  retireOpenPeriods: jest.fn(() =>
    record('retire periods', { retired: 0, keptInstances: 0 })(),
  ),
}));

const plan = (existingVersionId: string | null): DailyCalendarPlan =>
  ({
    site: { id: 's1', tenantId: 't1' },
    clock: {
      timeZone: 'Asia/Tehran',
      operationalDateAt: () => '2026-12-07',
    },
    scopeUnitId: 'u1',
    unitIds: ['u1'],
    dayStart: '06:00',
    effectiveFrom: '2026-12-08',
    switchStart: new Date('2026-12-08T02:30:00Z'),
    existingVersionId,
  }) as unknown as DailyCalendarPlan;

function service(): LossAccountingCalendarService {
  const publisher = { publish: jest.fn(record('publish', {})) };
  const periods = {
    materialize: jest.fn(record('materialize', { created: 0 })),
  };
  const built = new LossAccountingCalendarService(
    {} as SitesService,
    {} as CalendarVersionsService,
    publisher as unknown as CalendarPublishService,
    periods as unknown as PeriodMaterializerService,
    {} as Repository<CalendarVersion>,
  );
  const drafts = built as unknown as { draftFor: () => Promise<string> };
  jest.spyOn(drafts, 'draftFor').mockImplementation(record('draft', 'v2'));
  return built;
}

const context = { userId: 'admin', tenantId: 't1' } as RequestContext;
const manager = {} as EntityManager;

describe('LossAccountingCalendarService.apply: the plant lock before any cut (1.5 review fix 2)', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('a switch: draft (own transaction), plant lock, cuts, then publish', async () => {
    await service().apply(context, manager, plan(null), 3);

    expect(calls).toEqual([
      'draft',
      'plant lock',
      'cut periods',
      'cut instances',
      'publish',
      'retire periods',
      'materialize',
    ]);
  });

  it('a retry with the daily calendar already published: plant lock before the cuts', async () => {
    await service().apply(context, manager, plan('v1'), 3);

    expect(calls.slice(0, 3)).toEqual([
      'plant lock',
      'cut periods',
      'cut instances',
    ]);
    expect(calls).not.toContain('publish');
  });
});
