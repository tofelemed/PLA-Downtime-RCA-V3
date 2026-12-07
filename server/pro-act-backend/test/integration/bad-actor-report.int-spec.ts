import { randomUUID } from 'crypto';
import { reviewWindow } from '../../src/v2/reports/bad-actor-sql';
import { HDPE_SHIFTS_06 } from '../fixtures/time/hdpe-clock';
import { A, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { approvedValuation } from './support/approved-valuation';
import { RcaWorld } from './support/rca-world';

interface Item {
  rank: number;
  key: string;
  assetId: string;
  assetCode: string | null;
  failureMode: string | null;
  stops: number;
  downtimeSeconds: string;
  quantity: string | null;
  quantities: Array<{ uom: string | null; quantity: string }>;
  value: { currency: string; amount: string | null; status: string } | null;
  trigger: {
    state: string;
    thresholdSeconds: number | null;
    criticalAsset: boolean;
    seconds: number;
  };
}

interface Report {
  data: {
    month: string;
    from: string;
    to: string;
    windowDays: number;
    view: string;
    viewSource: string;
    uom: string | null;
    valuationStatus: string;
    periods: number;
    approvedPeriods: number;
    uncoveredPeriods: number;
    basis: string;
    items: Item[];
  };
}

const codeOf = (response: { body: unknown }) =>
  (response.body as { code: string }).code;

/**
 * CA8 monthly bad-actor review on real Postgres (test data): the extruder (asset A1) loses approved tonnes
 * in period A1 through a seal leak; a critical pump has two unapproved bearing stops of 5.5 h in March (no
 * approved loss). Ranked on the server by approved quantity, value (policy default view: economic) or
 * stops, per asset or failure mode, over the policy's 90 days ending at the end of March, with the
 * cumulative trigger state (4 h for a critical asset). Scope from identity; other units are 422.
 */
describe('bad-actor report (CA8)', () => {
  const env = new RcaWorld();
  const pump = randomUUID();
  let sealLeak = '';
  const report = async (query: string, token = env.admin) =>
    (
      (await env.get(`reports/bad-actors?${query}`, token).expect(200))
        .body as Report
    ).data;

  const stop = (start: string, hours: number, extra: object) =>
    env
      .post('production-events', {
        unitId: env.world.unitA1,
        eventType: 'ProductionLoss',
        physicalType: 'downtime',
        scheduleClass: 'unplanned',
        startTime: start,
        endTime: plus(start, hours * HOUR),
        ...extra,
      })
      .expect(201);

  beforeAll(async () => {
    await env.start();
    await env.rows(
      `INSERT INTO assets (id, code, name, unit_id, tenant_id, criticality) VALUES ($1, 'P-101', 'Feed pump', $2, $3, 'Critical')`,
      [pump, env.world.unitA1, env.world.tenantA],
    );
    const reason = await env.reasonCode('EXT');
    sealLeak = await env.lossEvent(env.world.unitA1, plus(A, HOUR), 1, {
      reasonCodeId: reason,
      assetId: env.world.assetA1,
      failureMode: 'Seal leak',
      scheduleClass: 'unplanned',
    });
    await stop('2027-03-20T08:00:00.000Z', 0.5, {
      assetId: pump,
      failureMode: 'Bearing',
    });
    await stop('2027-03-21T08:00:00.000Z', 5, {
      assetId: pump,
      failureMode: 'bearing ',
    });
    await env.settle();
    await approvedValuation(env);
    await env.settle();
    await env.approvePeriodA1(reason);
  });
  afterAll(() => env.stop());

  it('by approved quantity (default): the extruder first with its approved economic value; the window is 90 days to month end', async () => {
    const data = await report('month=2027-03');
    expect(data).toMatchObject({
      month: '2027-03',
      // the plant day start (06:00 Asia/Tehran) of 1 Apr and of 90 days earlier (Task 1.4)
      to: '2027-04-01T02:30:00.000Z',
      from: '2027-01-01T02:30:00.000Z',
      windowDays: 90,
      view: 'economic_impact',
      viewSource: 'approved_snapshot',
      uom: 't',
    });
    // QA re-test N7: periods no approved plan covers are counted apart from those waiting for approval
    expect(data.uncoveredPeriods).toBeGreaterThanOrEqual(0);
    expect(data.uncoveredPeriods).toBeLessThanOrEqual(
      data.periods - data.approvedPeriods,
    );
    expect(data.basis).toMatch(/^Lost quantity and value: approved plan/);
    // only assets with approved loss compete on approved quantity: the pump's stops are not approved loss
    expect(data.items).toHaveLength(1);
    const [first] = data.items;
    expect(first).toMatchObject({
      rank: 1,
      assetId: env.world.assetA1,
      stops: 1,
      failureMode: null,
    });
    expect(Number(first.quantity)).toBeGreaterThan(0);
    expect(first.value).toMatchObject({ currency: 'USD', status: 'valued' });
    expect(Number(first.value?.amount)).toBe(Number(first.quantity) * 300);
  });

  it('approved loss keeps the view it was approved in when the policy default changes (Bad actors and the stop)', async () => {
    const setDefault = (basis: string) =>
      env.rows(
        `UPDATE accounting_policies SET body = jsonb_set(body, '{defaultBasis}', to_jsonb($2::text))
          WHERE tenant_id = $1 AND policy_kind = 'valuation_basis' AND scope_key = 'tenant'`,
        [env.world.tenantA, basis],
      );
    const [{ basis: before }] = await env.rows<{ basis: string }>(
      `SELECT body->>'defaultBasis' AS basis FROM accounting_policies
        WHERE tenant_id = $1 AND policy_kind = 'valuation_basis' AND scope_key = 'tenant'
        ORDER BY version DESC LIMIT 1`,
      [env.world.tenantA],
    );
    await setDefault('standard_cost');
    try {
      const data = await report('month=2027-03');
      expect(data).toMatchObject({
        view: 'economic_impact',
        viewSource: 'approved_snapshot',
      });
      const losses = (
        await env
          .get(`production-events/${sealLeak}/attributed-losses`)
          .expect(200)
      ).body as { valuationView: string; valuationViewSource: string };
      expect(losses).toMatchObject({
        valuationView: 'economic_impact',
        valuationViewSource: 'approved_snapshot',
      });
      // a window with no approved period has no frozen view: the policy default now
      expect(await report('month=2027-07')).toMatchObject({
        view: 'standard_cost',
        viewSource: 'policy_default',
      });
    } finally {
      await setDefault(before);
    }
  });

  it('the critical pump is over its halved bad-actor limit (5.5 h ≥ 4 h); by stops it ranks first', async () => {
    const data = await report('month=2027-03&rankBy=stops&limit=1');
    expect(data.items).toHaveLength(1);
    expect(data.items[0]).toMatchObject({
      assetId: pump,
      assetCode: 'P-101',
      stops: 2,
      downtimeSeconds: '19800',
    });
    expect(data.items[0].trigger).toMatchObject({
      thresholdSeconds: 14400,
      criticalAsset: true,
      seconds: 19800,
    });
    expect(['fired', 'over_threshold']).toContain(data.items[0].trigger.state);
  });

  it('per failure mode the CA8 identity is normalized (case and spacing); by value only valued loss competes', async () => {
    const byStops = await report(
      'month=2027-03&groupBy=failure_mode&rankBy=stops',
    );
    expect(byStops.items.map((i) => [i.failureMode, i.stops])).toEqual([
      ['mode:bearing', 2],
      ['mode:seal leak', 1],
    ]);
    const byValue = await report(
      'month=2027-03&groupBy=failure_mode&rankBy=value',
    );
    expect(byValue.items.map((i) => i.failureMode)).toEqual(['mode:seal leak']);
    expect(byValue.items[0].value).toMatchObject({
      currency: 'USD',
      status: 'valued',
    });
  });

  it('?currency=IRR is refused at the DTO (422 VALIDATION_FAILED); without currency the report is in USD', async () => {
    const irr = await env
      .get('reports/bad-actors?month=2027-03&rankBy=value&currency=IRR')
      .expect(422);
    expect(irr.body).toMatchObject({
      code: 'VALIDATION_FAILED',
      fieldErrors: [expect.objectContaining({ field: 'currency' })],
    });
    expect(await report('month=2027-03&rankBy=value')).toMatchObject({
      currency: 'USD',
    });
  });

  it('another month has nothing; scope comes from identity (other units 422, a malformed month 422)', async () => {
    expect((await report('month=2027-07')).items).toEqual([]);
    const limited = await env.unitUser(
      env.world.unitA1,
      'reliability_engineer',
    );
    const other = await env
      .get(
        `reports/bad-actors?month=2027-03&unitIds=${env.world.unitA2}`,
        limited,
      )
      .expect(422);
    expect(codeOf(other)).toBe('INVALID_REFERENCE');
    await env.get('reports/bad-actors?month=2027-3').expect(422);
    const jalali = await env
      .get('reports/bad-actors?month=1405-07')
      .expect(422);
    expect(codeOf(jalali)).toBe('MONTH_KEY_AMBIGUOUS');
    // tenant B has no published calendar, so no production day can be named (review focus 4)
    const noCalendar = await env
      .get('reports/bad-actors?month=2027-03', env.adminB)
      .expect(422);
    expect(codeOf(noCalendar)).toBe('NO_PUBLISHED_CALENDAR');
  });

  it('a Persian plant names a Jalali month: 1405-12 (Esfand) ends at the day start of Farvardin 1, 06:00 Tehran = 2027-03-21T02:30Z', async () => {
    await env.rows(
      `UPDATE tenants SET calendar_system = 'persian' WHERE id::text = $1`,
      [env.world.tenantA],
    );
    try {
      const data = (await report(
        'month=1405-12&rankBy=stops',
      )) as Report['data'] & { calendar: string };
      expect(data).toMatchObject({
        calendar: 'persian',
        to: '2027-03-21T02:30:00.000Z',
        from: '2026-12-21T02:30:00.000Z',
      });
      // the 21 March stop is already in Farvardin 1406: only the 20 March pump stop is in Esfand's window
      expect(data.items.find((i) => i.assetId === pump)?.stops).toBe(1);
    } finally {
      await env.rows(
        `UPDATE tenants SET calendar_system = 'gregorian' WHERE id::text = $1`,
        [env.world.tenantA],
      );
    }
  });

  it('the review window of Aban 1405 ends at the plant day start of 1 Azar, not at UTC or local midnight', async () => {
    // HDPE-TRAIN shape: Asia/Tehran, Persian months, a published site calendar from 06:00 (HDPE_SHIFTS_06)
    const manager = env.harness.dataSource.manager;
    const tenantId = randomUUID();
    await manager.query(
      `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, calendar_system, week_start, weekend_days)
       VALUES ($1, $2, $2, $3, true, 'Asia/Tehran', 'persian', 'saturday', '{4,5}')`,
      [tenantId, `HDPE-${tenantId.slice(0, 8)}`, env.world.organizationId],
    );
    const [site] = await manager.query<Array<{ id: string }>>(
      `INSERT INTO sites (tenant_id, name, timezone, timezone_fallback, operational_day_start, is_default, row_version)
       VALUES ($1, 'HDPE', 'Asia/Tehran', false, '06:00', true, 1) RETURNING id`,
      [tenantId],
    );
    await manager.query(
      `INSERT INTO calendar_versions (tenant_id, row_version, site_id, unit_id, version, state, timezone,
         operational_day_start, shift_templates, effective_from, published_at)
       VALUES ($1, 1, $2, NULL, 1, 'published', 'Asia/Tehran', '06:00', $3::jsonb, '2026-01-01', now())`,
      [tenantId, site.id, JSON.stringify(HDPE_SHIFTS_06)],
    );
    // 1 Azar 1405 = 2026-11-22; 90 days earlier = 2026-08-24
    expect(
      await reviewWindow(manager, { tenantId, month: '1405-08', days: 90 }),
    ).toMatchObject({
      to: new Date('2026-11-22T02:30:00Z'),
      from: new Date('2026-08-24T02:30:00Z'),
    });
  });
});
