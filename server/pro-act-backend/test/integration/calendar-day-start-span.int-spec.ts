import { randomUUID } from 'crypto';
import { HDPE_SHIFTS_06, HDPE_SHIFTS_07 } from '../fixtures/time/hdpe-clock';
import { ApiError, CalendarWorld } from './support/calendar-world';
import { seedPlant } from './support/seed-plant';
import { signToken } from './support/test-app';

interface Refusal extends ApiError {
  details?: Record<string, unknown>;
}

/** A new HDPE plant (Asia/Tehran) with Extruder1 and BAG1, a drafter and a second calendar writer. */
interface Plant {
  tenantId: string;
  extruder1: string;
  bag1: string;
  admin: string;
  publisher: string;
}

const at06 = { operationalDayStart: '06:00', shiftTemplates: HDPE_SHIFTS_06 };
const at07 = { operationalDayStart: '07:00', shiftTemplates: HDPE_SHIFTS_07 };

/**
 * Task 1.5 fix round 1 (T05 closed): a version's day start is checked over its whole span `[effectiveFrom,
 * effectiveTo)` against every day start in force there — the published site versions of every site and every
 * published unit override, each where it wins resolution — whichever was written first; and concurrent writes of
 * one plant are serialised. Each case gets its own HDPE plant (dates after the 90-day horizon, so publishing
 * generates nothing). Test data only.
 */
describe('one production day per plant over the whole span of a calendar version (Task 1.5 fix round 1)', () => {
  const env = new CalendarWorld();

  async function freshPlant(): Promise<Plant> {
    const tenantId = randomUUID();
    await seedPlant(env.harness.dataSource, tenantId);
    await env.setPlantZone(tenantId, 'Asia/Tehran');
    const [{ org }] = await env.rows<{ org: string }>(
      `SELECT organization_id AS org FROM tenants WHERE id = $1`,
      [tenantId],
    );
    const unit = async (name: string) => {
      const id = randomUUID();
      await env.rows(
        `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, $3, $4, $5)`,
        [id, `${name.toUpperCase()}-${id.slice(0, 4)}`, name, tenantId, org],
      );
      return id;
    };
    const token = () =>
      signToken(env.app, {
        userId: randomUUID(),
        tenantId,
        role: 'TenantAdmin',
      });
    const plant = {
      tenantId,
      extruder1: await unit('Extruder1'),
      bag1: await unit('BAG1'),
      admin: token(),
      publisher: token(),
    };
    await publishIn(plant, { ...at06, effectiveFrom: '2026-10-01' });
    return plant;
  }

  const publishIn = (plant: Plant, body: Record<string, unknown>) =>
    env.publish(body, plant.admin, plant.publisher);
  const refusal = async (plant: Plant, body: object) =>
    (await env.post('calendar-versions', body, plant.admin).expect(422))
      .body as Refusal;

  beforeAll(() => env.start());
  afterAll(() => env.stop());

  it('an open-ended unit override at 06:00 is refused when the site moves to 07:00 later in its span (guard 1 over the span)', async () => {
    const plant = await freshPlant();
    await publishIn(plant, { ...at07, effectiveFrom: '2027-06-01' });
    const res = await refusal(plant, {
      ...at06,
      unitId: plant.extruder1,
      effectiveFrom: '2027-05-01',
    });
    expect(res.code).toBe('DAY_START_DIFFERS_FROM_SITE');
    // bounded before the site's change, the same override is consistent
    await env
      .post(
        'calendar-versions',
        {
          ...at06,
          unitId: plant.extruder1,
          effectiveFrom: '2027-05-01',
          effectiveTo: '2027-06-01',
        },
        plant.admin,
      )
      .expect(201);
  });

  it('a non-default site at 06:00 is refused when the default site moves to 07:00 later in its span (guard 2 over the span)', async () => {
    const plant = await freshPlant();
    await publishIn(plant, { ...at07, effectiveFrom: '2027-06-01' });
    const site = await env
      .post('sites', { name: 'Bagging hall' }, plant.admin)
      .expect(201);
    const siteId = (site.body as { id: string }).id;
    const res = await refusal(plant, {
      ...at06,
      siteId,
      effectiveFrom: '2027-05-01',
    });
    expect(res).toMatchObject({
      code: 'DAY_START_DIFFERS_FROM_SITE',
      details: { siteId },
    });
  });

  it('another site’s open-ended calendar at 06:00 blocks the default site moving to 07:00 (every site is checked)', async () => {
    const plant = await freshPlant();
    const site = await env
      .post('sites', { name: 'Bagging hall' }, plant.admin)
      .expect(201);
    const siteId = (site.body as { id: string }).id;
    await publishIn(plant, { ...at06, siteId, effectiveFrom: '2026-11-01' });
    const res = await refusal(plant, { ...at07, effectiveFrom: '2027-06-01' });
    expect(res).toMatchObject({ code: 'DAY_START_DIFFERS_FROM_SITE' });
    expect(res.message).toContain('Bagging hall');
  });

  it('names each unit calendar in the way with its day start; a bounded site version is not refused by one that wins only after it', async () => {
    const plant = await freshPlant();
    await publishIn(plant, {
      ...at06,
      unitId: plant.extruder1,
      effectiveFrom: '2027-04-01',
      effectiveTo: '2027-06-01',
    });
    const res = await refusal(plant, { ...at07, effectiveFrom: '2027-05-01' });
    expect(res).toMatchObject({
      code: 'DAY_START_DIFFERS_FROM_UNIT_OVERRIDE',
      details: {
        unitIds: [plant.extruder1],
        units: [
          expect.objectContaining({ name: 'Extruder1', dayStart: '06:00' }),
        ],
      },
    });
    expect(res.message).toContain('Extruder1');
    expect(res.message).toContain('06:00');
    // the override ends on 2027-06-01: a site version from then on, or one ending before 2027-04-01, passes
    await env
      .post(
        'calendar-versions',
        { ...at07, effectiveFrom: '2027-06-01' },
        plant.admin,
      )
      .expect(201);
    await env
      .post(
        'calendar-versions',
        { ...at07, effectiveFrom: '2027-03-01', effectiveTo: '2027-04-01' },
        plant.admin,
      )
      .expect(201);
  });

  it('two drafts that disagree, published at the same time: one publication is refused (plant lock)', async () => {
    const plant = await freshPlant();
    const draft = async (body: object) =>
      (
        (await env.post('calendar-versions', body, plant.admin).expect(201))
          .body as { id: string }
      ).id;
    const override = await draft({
      ...at06,
      unitId: plant.bag1,
      effectiveFrom: '2027-06-01',
    });
    const siteChange = await draft({ ...at07, effectiveFrom: '2027-06-01' });
    const publish = (id: string) =>
      env.post(`calendar-versions/${id}/publish`, {}, plant.publisher);
    const results = await Promise.all([publish(override), publish(siteChange)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
    const refused = results.find((r) => r.status === 422);
    expect((refused?.body as ApiError).code).toMatch(
      /^DAY_START_DIFFERS_FROM_(SITE|UNIT_OVERRIDE)$/,
    );
  });
});
