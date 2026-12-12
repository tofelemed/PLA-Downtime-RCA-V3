import { randomUUID } from 'crypto';
import { GoLiveService } from '../../src/v2/equipment-setup/go-live.service';
import { GoLiveCheckV2View } from '../../src/v2/equipment-setup/go-live-v2.view';
import { check } from '../../src/v2/equipment-setup/readiness-checks';
import { TOPIC } from '../fixtures/mqtt/gateway';
import { approvedCadence, unitVersion } from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { signToken, TEST_NOW } from './support/test-app';

interface CheckBody {
  id: string;
  status: string;
}
interface GateBody {
  passed: boolean;
  failing: CheckBody[];
  live: { from: string; by: string | null; basis: string } | null;
}

/** 4 Nov 2026 00:00 UTC: the gate window [4 Nov, 5 Dec) holds the contract samples' 4 Nov stops. */
const FROM_4NOV = '2026-11-04T00:00:00.000Z';
/** After the test app's fixed clock (TEST_NOW, 2030): a go-live instant in the future. */
const AFTER_TEST_NOW = new Date(
  TEST_NOW.getTime() + 24 * 3_600_000,
).toISOString();

/**
 * P7 7.8 (R9, N18): a unit with a failing go-live check cannot be marked live. HDPE-TRAIN gateway world: connection A
 * is active, Extruder1's approved loss accounting is declared and Extruder1 has no PLA cadence row, so `cadence` needs
 * attention; POLY1's 4 Nov stop with an unknown reason (PROC-KILL) is stored uncoded and opens no item, so `code_mapping`
 * does not fail on it (12 Dec 2026: unknown codes no longer open linked quarantines). The clock is WORLD_NOW (6 Nov). The world does not carry every approval the gate reads (codes, valuation policy and
 * margin, plant-rule sign-off, signals, state mapping, message types stay open), so the 200 path takes a passing
 * verdict from the gate (its rules are covered by go-live-gate.spec) and checks what is stored. Test data only.
 */
describe('the go-live gate (7.8, R9)', () => {
  const env = new GatewayWorld();
  let manager = '';

  const gateOf = async (unitId: string, from?: string): Promise<GateBody> => {
    const query = from ? `&from=${encodeURIComponent(from)}` : '';
    return (
      await env
        .get(`equipment-setup/go-live?unitId=${unitId}${query}`)
        .expect(200)
    ).body as GateBody;
  };
  const failingIds = async (unitId: string, from?: string) =>
    (await gateOf(unitId, from)).failing.map((check) => check.id);
  const liveFrom = async (unitId: string) =>
    (
      await env.rows<{ live_from: Date | null }>(
        `SELECT live_from FROM units WHERE id = $1`,
        [unitId],
      )
    )[0].live_from;
  const counts = async () =>
    (
      await env.rows<{ units: string; audits: string }>(
        `SELECT (SELECT count(*) FROM units WHERE live_from IS NOT NULL) AS units, (SELECT count(*) FROM audit_log) AS audits`,
      )
    )[0];

  beforeAll(async () => {
    await env.start();
    manager = signToken(env.app, {
      userId: randomUUID(),
      tenantId: env.world.tenantA,
      role: 'manager_approver',
    });
    await unitVersion(env, env.extruder1, {
      lossBasis: 'declared',
      targetSource: 'declared',
    });
  }, 600_000);
  afterAll(() => env.stop());

  it('a unit without a cadence row cannot be marked live: 422 READINESS_FAILED naming cadence (04 test)', async () => {
    const response = await env
      .post(`units/${env.extruder1}/go-live`, {}, manager)
      .expect(422);
    expect(response.body).toMatchObject({
      code: 'READINESS_FAILED',
      details: {
        failing: expect.arrayContaining([
          expect.objectContaining({ id: 'cadence' }),
        ]) as unknown,
      },
    });
    expect(await liveFrom(env.extruder1)).toBeNull();
  });

  it('after the cadence row is approved, cadence leaves the failing checks', async () => {
    await approvedCadence(env, env.extruder1, [
      { fromDate: '2026-11-01', grain: 'shift' },
    ]);
    expect(await failingIds(env.extruder1)).not.toContain('cadence');
  });

  it('a unit already live is 409 UNIT_ALREADY_LIVE', async () => {
    await env.rows(
      `UPDATE units SET live_from = $2, live_readiness = '{"basis":"gate"}' WHERE id = $1`,
      [env.poly1, FROM_4NOV],
    );
    try {
      const response = await env
        .post(`units/${env.poly1}/go-live`, {}, manager)
        .expect(409);
      expect((response.body as { code: string }).code).toBe(
        'UNIT_ALREADY_LIVE',
      );
    } finally {
      await env.rows(
        `UPDATE units SET live_from = NULL, live_readiness = NULL WHERE id = $1`,
        [env.poly1],
      );
    }
  });

  it('an unknown reason code on the unit opens no item, so code_mapping does not fail', async () => {
    await env.deliver(
      TOPIC.downtime,
      env.fresh(7, { reason_code: 'PROC-KILL' }),
    );
    const [stop] = await env.events(
      'downtime:MRN-HDPE-POLY1-DT-20261104T0550Z',
    );
    expect(stop.reason_code_id).toBeNull();
    expect(await env.openExceptions('unknown_code')).toEqual([]);
    expect(await failingIds(env.poly1, FROM_4NOV)).not.toContain(
      'code_mapping',
    );
  });

  it('a retired unit is 409 MASTER_DATA_RETIRED; an operator is 403; a from in the future is 400', async () => {
    const operator = signToken(env.app, {
      userId: randomUUID(),
      tenantId: env.world.tenantA,
      role: 'operator',
    });
    await env.post(`units/${env.extruder1}/go-live`, {}, operator).expect(403);
    const future = await env
      .post(`units/${env.extruder1}/go-live`, { from: AFTER_TEST_NOW }, manager)
      .expect(400);
    expect((future.body as { code: string }).code).toBe('GO_LIVE_IN_FUTURE');
    await env.rows(`UPDATE units SET retired_at = $2 WHERE id = $1`, [
      env.poly1,
      FROM_4NOV,
    ]);
    try {
      const retired = await env
        .post(`units/${env.poly1}/go-live`, {}, manager)
        .expect(409);
      expect((retired.body as { code: string }).code).toBe(
        'MASTER_DATA_RETIRED',
      );
    } finally {
      await env.rows(`UPDATE units SET retired_at = NULL WHERE id = $1`, [
        env.poly1,
      ]);
    }
  });

  it('the 200 path stores live_from, live_by and the gate checks; the gate is read without holding the unit row lock (P7 review M9)', async () => {
    const service = env.app.get(GoLiveService);
    let lockFree: boolean | null = null;
    const passing = jest
      .spyOn(service, 'check')
      .mockImplementationOnce(
        async (_context, unitId, from): Promise<GoLiveCheckV2View> => {
          // another connection takes the unit row at once: nobody holds it while the gate reads
          lockFree = await env
            .rows(`SELECT 1 FROM units WHERE id = $1 FOR UPDATE NOWAIT`, [
              unitId,
            ])
            .then(() => true)
            .catch(() => false);
          return {
            unitId,
            from: (from ?? new Date()).toISOString(),
            live: null,
            passed: true,
            failing: [],
            checks: [check('unit', 'ready', 'The unit is active')],
          };
        },
      );
    try {
      const response = await env
        .post(`units/${env.extruder1}/go-live`, { from: FROM_4NOV }, manager)
        .expect(200);
      expect(response.body).toMatchObject({
        id: env.extruder1,
        liveFrom: FROM_4NOV,
        liveBasis: 'gate',
      });
    } finally {
      passing.mockRestore();
    }
    expect(lockFree).toBe(true);
    const [stored] = await env.rows<{
      live_from: Date;
      live_by: string | null;
      live_readiness: { basis: string; checks: CheckBody[] };
    }>(`SELECT live_from, live_by, live_readiness FROM units WHERE id = $1`, [
      env.extruder1,
    ]);
    expect(stored.live_from.toISOString()).toBe(FROM_4NOV);
    expect(stored.live_by).not.toBeNull();
    expect(stored.live_readiness).toMatchObject({
      basis: 'gate',
      checks: [{ id: 'unit', status: 'ready' }],
    });
    const again = await env
      .post(`units/${env.extruder1}/go-live`, {}, manager)
      .expect(409);
    expect((again.body as { code: string }).code).toBe('UNIT_ALREADY_LIVE');
    await env.rows(
      `UPDATE units SET live_from = NULL, live_by = NULL, live_readiness = NULL WHERE id = $1`,
      [env.extruder1],
    );
  });

  it('GET go-live never writes (live units and audit entries unchanged)', async () => {
    const before = await counts();
    await gateOf(env.extruder1);
    await gateOf(env.poly1, FROM_4NOV);
    expect(await counts()).toEqual(before);
  });
});
