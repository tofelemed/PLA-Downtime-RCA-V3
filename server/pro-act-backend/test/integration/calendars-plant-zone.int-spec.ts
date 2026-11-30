import { SitesService } from '../../src/calendar/sites.service';
import {
  ApiError,
  CalendarWorld,
  threeShiftCalendar,
} from './support/calendar-world';

interface VersionBody {
  id: string;
  timezone: string;
  operationalDayStart: string;
}

interface OwnCalendarUnitsBody {
  siteId: string;
  asOfDate: string | null;
  unitIds: string[];
}

/**
 * Task 1.4 (T13) on the v2 calendar API: the plant owns the time zone. Tenant B runs on Asia/Tehran and has no
 * published calendar: a version in another zone is refused on create and on update (B-1.4), a version sent
 * without a zone is stored in the plant zone, and before the plant has a published site calendar no unit is on
 * its own calendar (200, `asOfDate` null). Test data only.
 */
describe('calendar versions: the plant owns the time zone (Task 1.4, T13)', () => {
  const env = new CalendarWorld();
  const world = {
    post: (path: string, body: object) => env.post(path, body, env.adminB),
    patch: (path: string, body: object, etag: string) =>
      env.patch(path, body, etag, env.adminB),
  };

  beforeAll(async () => {
    await env.start();
    await env.setPlantZone(env.world.tenantB, 'Asia/Tehran');
  });
  afterAll(() => env.stop());

  it('before the plant has a published site calendar no unit is on its own calendar: 200, asOfDate null (fix round 1)', async () => {
    const site = await env.app.get(SitesService).defaultSite(env.world.tenantB);
    const own = await env
      .get(`calendar-versions/own-calendar-units?siteId=${site.id}`, env.adminB)
      .expect(200);
    expect(own.body as OwnCalendarUnitsBody).toEqual({
      siteId: site.id,
      asOfDate: null,
      unitIds: [],
    });
  });

  it('a calendar version in a zone other than the plant zone is 422 TIMEZONE_NOT_PLANT_ZONE', async () => {
    const res = await world
      .post('calendar-versions', {
        ...threeShiftCalendar('Europe/Berlin'),
        effectiveFrom: '2026-11-01',
      })
      .expect(422);
    expect((res.body as ApiError).code).toBe('TIMEZONE_NOT_PLANT_ZONE');
  });

  it('updating a draft calendar version to another zone is 422 TIMEZONE_NOT_PLANT_ZONE (update path, B-1.4)', async () => {
    const draft = await world
      .post('calendar-versions', {
        ...threeShiftCalendar('Asia/Tehran'),
        effectiveFrom: '2026-11-01',
      })
      .expect(201);
    const { id } = draft.body as VersionBody;
    const res = await world
      .patch(
        `calendar-versions/${id}`,
        { timezone: 'Europe/Berlin' },
        draft.headers.etag,
      )
      .expect(422);
    expect((res.body as ApiError).code).toBe('TIMEZONE_NOT_PLANT_ZONE');
    // the plant zone itself, or no zone at all, still saves (14:00: shift B starts then, Task 1.5 T06)
    const same = await world
      .patch(
        `calendar-versions/${id}`,
        { timezone: 'Asia/Tehran', operationalDayStart: '14:00' },
        draft.headers.etag,
      )
      .expect(200);
    expect(same.body as VersionBody).toMatchObject({
      timezone: 'Asia/Tehran',
      operationalDayStart: '14:00',
    });
  });

  it('a version sent without a zone is stored in the plant zone', async () => {
    const { shiftTemplates } = threeShiftCalendar('Asia/Tehran') as {
      shiftTemplates: object[];
    };
    const draft = await world
      .post('calendar-versions', {
        shiftTemplates,
        // the plant has no published calendar yet, so its calendar names the day start (Task 1.5)
        operationalDayStart: '06:00',
        effectiveFrom: '2026-11-15',
      })
      .expect(201);
    expect((draft.body as VersionBody).timezone).toBe('Asia/Tehran');
  });
});
