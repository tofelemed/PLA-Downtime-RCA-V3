import { TOPIC } from '../fixtures/mqtt/gateway';
import { GatewayWorld } from './support/gateway-world';

const TOTALISER = 'MRN.HDPE.EXT1.FQ1001.TOT';
const RUN_STATE = 'MRN.HDPE.EXT1.YS1001.ST';
const RATE = 'MRN.HDPE.EXT1.FI1001.PV';

/**
 * P3 3.3c, isolated proact_p3_test, `LEGACY_INTAKE_ENABLED` at its default (off): a `measurement` batch of contract
 * 1.0 (06 §3.3) stores each bound point's samples on the signal version effective at its timestamp, lists the
 * points no signal is bound to, and replaces an edited value per point and time (06 §4.3). Signals: the Extruder1
 * totaliser (counter, t) and run state (state), created through `POST /v2/signals` on the gateway connection; the
 * rate point stays unbound. The cases build on each other in order.
 */
describe('MQTT gateway measurement batches (P3 3.3c)', () => {
  const env = new GatewayWorld();

  beforeAll(async () => {
    await env.start();
    const signal = (body: Record<string, unknown>) =>
      env
        .post('signals', {
          connectionId: env.connection,
          unitId: env.extruder1,
          ...body,
        })
        .expect(201);
    await signal({
      name: 'Extruder1 totaliser',
      sourceKey: TOTALISER,
      semanticType: 'counter',
      canonicalUom: 't',
    });
    await signal({
      name: 'Extruder1 run state',
      sourceKey: RUN_STATE,
      semanticType: 'state',
    });
  });
  afterAll(() => env.stop());

  it('sample 8 stores the bound totaliser and run-state samples and lists the unbound rate point', async () => {
    const { outcome } = await env.deliver(
      TOPIC.measurement('Extruder1'),
      env.fresh(8),
    );
    expect(outcome?.status === 'processed' && outcome.result).toMatchObject({
      status: 'applied',
      outcome: 'samples_stored',
      detail: { stored: 3, unchanged: 0, unmapped: 2, uomMismatch: 0 },
    });
    expect(
      (await env.storedSamples(TOTALISER)).map((s) => [
        s.observed_at.toISOString(),
        Number(s.value),
        s.quality,
      ]),
    ).toEqual([
      ['2026-11-03T12:05:00.000Z', 182734.62, 'good'],
      ['2026-11-03T12:06:00.000Z', 182734.65, 'good'],
    ]);
    expect((await env.storedSamples(RUN_STATE))[0]).toMatchObject({
      state_name: 'STOP',
    });
    expect(
      (await env.pointIssues()).map((p) => [
        p.point,
        p.issue,
        Number(p.samples),
      ]),
    ).toEqual([[RATE, 'unmapped', 2]]);
  });

  it('the same batch again is a duplicate; an edited value for the same point and time replaces it (06 §4.3)', async () => {
    expect(
      (await env.deliver(TOPIC.measurement('Extruder1'), env.fresh(8))).accepted
        .status,
    ).toBe('duplicate');
    const edited = env.fresh(8);
    (edited.samples as Array<Record<string, unknown>>)[4].value = 182734.7; // FQ1001.TOT at 12:06:00Z
    // same event_id and revision 1, new content → its own source object
    const { outcome } = await env.deliver(
      TOPIC.measurement('Extruder1'),
      edited,
    );
    expect(outcome?.status === 'processed' && outcome.result).toMatchObject({
      status: 'applied',
      detail: { stored: 1, unchanged: 2, unmapped: 2 },
    });
    // the reader keeps the newest row per observed_at
    expect(Number((await env.storedSamples(TOTALISER)).at(-1)?.value)).toBe(
      182734.7,
    );
    expect(
      (await env.pointIssues()).map((p) => [
        p.point,
        p.issue,
        Number(p.samples),
      ]),
    ).toEqual([[RATE, 'unmapped', 4]]);
  });

  it('a value in another unit than the signal is stored bad and flagged, never converted, and listed', async () => {
    const batch = env.fresh(8, {
      event_id: 'MRN-HDPE-EXT1-MEAS-20261103T121000Z',
      samples: [
        {
          point: TOTALISER,
          value: 182.7347,
          uom: 'kt',
          timestamp: '2026-11-03T12:10:00Z',
          quality: { good: true },
        },
      ],
    });
    const { outcome } = await env.deliver(
      TOPIC.measurement('Extruder1'),
      batch,
    );
    expect(outcome?.status === 'processed' && outcome.result).toMatchObject({
      status: 'applied',
      detail: { stored: 1, unchanged: 0, unmapped: 0, uomMismatch: 1 },
    });
    expect((await env.storedSamples(TOTALISER)).at(-1)).toMatchObject({
      value: '182.73470000',
      quality: 'bad',
      quality_flags: ['uom_mismatch'],
    });
    expect(
      (await env.pointIssues()).map((p) => [p.point, p.issue, p.delivered_uom]),
    ).toEqual([
      [RATE, 'unmapped', 't/h'],
      [TOTALISER, 'uom_mismatch', 'kt'],
    ]);
  });

  it('a batch for a unit code the plant does not have is quarantined unknown_unit, nothing stored', async () => {
    const batch = env.fresh(8, { unit_code: 'EXT9' });
    const { outcome } = await env.deliver(TOPIC.measurement('EXT9'), batch);
    expect(outcome?.status === 'processed' && outcome.result).toMatchObject({
      status: 'quarantined',
      errorCode: 'unknown_unit',
    });
    expect(await env.storedSamples(TOTALISER)).toHaveLength(3);
  });

  it("binding the rate point resolves its issue; re-binding it to another unit's signal is refused 422 (P3 fix wave)", async () => {
    await env
      .post('signals', {
        connectionId: env.connection,
        unitId: env.extruder1,
        name: 'Extruder1 rate',
        sourceKey: RATE,
        semanticType: 'rate',
        canonicalUom: 't/h',
        rateTimebase: 'h',
      })
      .expect(201);
    expect((await env.pointIssues()).map((p) => p.point)).toEqual([TOTALISER]);
    const [kept] = await env.rows<{ unit_code: string }>(
      `SELECT "unit_code" FROM "gateway_point_issues" WHERE "point" = $1 AND "resolved_at" IS NOT NULL`,
      [RATE],
    );
    expect(kept.unit_code).toBe('Extruder1');
    const refused = await env
      .post('signals', {
        connectionId: env.connection,
        unitId: env.poly1,
        name: 'POLY1 rate',
        sourceKey: RATE,
        semanticType: 'rate',
        canonicalUom: 't/h',
        rateTimebase: 'h',
      })
      .expect(422);
    expect((refused.body as { code: string }).code).toBe('POINT_UNIT_MISMATCH');
  });
});
