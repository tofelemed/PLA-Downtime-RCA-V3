import { EntityManager, Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { CalendarMaterializerService } from './calendar-materializer.service';
import { CalendarPublishService } from './calendar-publish.service';
import { CalendarVersionsService } from './calendar-versions.service';
import { DayStartInput } from './day-start-guards';
import { CalendarVersion } from './entities/calendar-version.entity';
import { SitesService } from './sites.service';

const calls: string[] = [];
const checked: DayStartInput[] = [];

jest.mock('./day-start-guards', () => ({
  lockPlantCalendars: jest.fn(() => {
    calls.push('plant lock');
    return Promise.resolve();
  }),
  assertDayStartConsistent: jest.fn((_m: unknown, input: DayStartInput) => {
    calls.push('day-start check');
    checked.push(input);
    return Promise.resolve();
  }),
}));

jest.mock('./plant-clock.service', () => ({
  asPlantClockUnprocessable: <T>(work: () => T): T => work(),
  loadPlantClock: () => Promise.resolve({ timeZone: 'Asia/Tehran' }),
  loadPlantZone: () => Promise.resolve('Asia/Tehran'),
}));

jest.mock('./calendar-versions.service', () => ({
  ...jest.requireActual<object>('./calendar-versions.service'),
  assertValid: jest.fn(),
  assertGenerates: jest.fn(),
}));

const draft = (effectiveTo: string | null): CalendarVersion =>
  ({
    id: 'v1',
    tenantId: 't1',
    siteId: 's1',
    unitId: null,
    version: 2,
    state: 'draft',
    operationalDayStart: '06:00',
    shiftTemplates: [],
    workingIntervals: [],
    holidays: [],
    exclusions: [],
    effectiveFrom: '2030-01-01',
    effectiveTo,
  }) as unknown as CalendarVersion;

/** A manager that records its row lock and answers the row as it is under the locks. */
function recordingManager(locked: CalendarVersion): EntityManager {
  return {
    findOneOrFail: jest.fn(() => {
      calls.push('row lock');
      return Promise.resolve(locked);
    }),
    save: jest.fn((row: CalendarVersion) => Promise.resolve(row)),
  } as unknown as EntityManager;
}

function serviceReading(stale: CalendarVersion): CalendarPublishService {
  const versions = { getWritable: () => Promise.resolve(stale) };
  const sites = {
    resolve: () => Promise.resolve({ id: 's1', tenantId: 't1' }),
    unitIdsOf: () => Promise.resolve(['u1']),
  };
  const materializer = {
    today: () => '2026-12-07',
    materialize: jest.fn().mockResolvedValue([]),
  };
  return new CalendarPublishService(
    {} as Repository<CalendarVersion>,
    versions as unknown as CalendarVersionsService,
    sites as unknown as SitesService,
    materializer as unknown as CalendarMaterializerService,
  );
}

const context = { userId: 'admin', tenantId: 't1' } as RequestContext;

describe('CalendarPublishService.publish: plant lock, then the row (1.5 review fix 2)', () => {
  beforeEach(() => {
    calls.length = 0;
    checked.length = 0;
  });

  it('takes the plant lock before the row lock, and checks the row read under them', async () => {
    const stale = draft(null);
    const locked = draft('2030-06-01');
    const service = serviceReading(stale);

    const result = await service.publish(
      context,
      'v1',
      {},
      recordingManager(locked),
    );

    expect(calls).toEqual(['plant lock', 'row lock', 'day-start check']);
    expect(checked[0].effectiveTo).toBe('2030-06-01');
    expect(result.version.state).toBe('published');
  });

  it('refuses a row published meanwhile without a reason (409 ALREADY_PUBLISHED)', async () => {
    const locked = { ...draft(null), state: 'published' } as CalendarVersion;
    const service = serviceReading(draft(null));

    await expect(
      service.publish(context, 'v1', {}, recordingManager(locked)),
    ).rejects.toMatchObject({ response: { code: 'ALREADY_PUBLISHED' } });
    expect(calls).toEqual(['plant lock', 'row lock']);
  });
});

describe('CalendarPublishService.publish: the window of a unit version that ends (7.2a, T09)', () => {
  const unitDraft = (): CalendarVersion => ({
    ...draft('2026-12-10'),
    unitId: 'u1',
    effectiveFrom: '2026-12-01',
  });
  const publishWith = async (version: CalendarVersion, retired = false) => {
    const materialize = jest.fn(() => Promise.resolve([]));
    const service = new CalendarPublishService(
      {} as Repository<CalendarVersion>,
      {
        getWritable: () => Promise.resolve(version),
      } as unknown as CalendarVersionsService,
      {
        resolve: () => Promise.resolve({ id: 's1', tenantId: 't1' }),
        unitIdsOf: () => Promise.resolve(['u1']),
        unretiredUnitIds: (_tenantId: string, unitIds: string[]) =>
          Promise.resolve(retired ? [] : unitIds),
      } as unknown as SitesService,
      {
        today: () => '2026-12-07',
        materialize,
      } as unknown as CalendarMaterializerService,
    );
    await service.publish(context, 'v1', {}, recordingManager(version));
    return materialize.mock.calls[0] as unknown as
      | [{ to: string; unitIds: string[] }]
      | undefined;
  };

  it('regenerates the unit up to the horizon: after the end date the site calendar applies again', async () => {
    const [request] = (await publishWith(unitDraft())) ?? [];
    expect(request?.to).toBe('2027-03-07');
    expect(request?.unitIds).toEqual(['u1']);
  });

  it('guard: a site version that ends regenerates only its own dates', async () => {
    const [request] =
      (await publishWith({
        ...unitDraft(),
        unitId: null,
      })) ?? [];
    expect(request?.to).toBe('2026-12-09');
  });

  it('a unit version of a retired unit is published but writes no shift instances (P7 review M2, F08)', async () => {
    expect(await publishWith(unitDraft(), true)).toBeUndefined();
  });
});
