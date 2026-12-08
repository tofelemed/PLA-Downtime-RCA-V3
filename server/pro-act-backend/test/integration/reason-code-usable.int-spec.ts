import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { ReasonCode } from '../../src/reason-code/reason-code.entity';
import { V2Module } from '../../src/v2/v2.module';
import { IntegrationHarness } from './harness';
import { EventWorld, seedEventWorld } from './support/seed-event-world';
import { bearer, createIntegrationApp, signToken } from './support/test-app';
import {
  ErrorBody,
  insertDowntimeEvents,
  json,
  Row,
  V2EventClient,
} from './support/v2-event-client';

type CodeKey = 'MECH' | 'MECH-VIBRATION' | 'MECH-OLD' | 'MECH-NEW';

interface RefusalBody extends ErrorBody {
  details: { reason: string; reasonCodeId: string } & Row;
  fieldErrors: Array<{ field: string; message: string }>;
}

/** 3 Nov 2026 08:00 and 10:00 Tehran (UTC+03:30). */
const STOP_START = '2026-11-03T04:30:00.000Z';
const STOP_END = '2026-11-03T06:30:00.000Z';

/**
 * P7 7.6 (D11, D-P7-5): an event write accepts only a reason code that is active, in force at the event start
 * and a leaf. Unit A1 stands for Extruder1 with an uncoded stop 08:00–10:00 Tehran on 3 Nov; the library has
 * MECH (parent), MECH-VIBRATION (leaf), MECH-OLD (retired 1 Nov) and MECH-NEW (in force from 1 Dec).
 */
describe('event writes accept only usable reason codes (7.6, D11)', () => {
  const harness = new IntegrationHarness();
  let app: INestApplication;
  let world: EventWorld;
  let token: string;
  let api: V2EventClient;
  const codes = {} as Record<CodeKey, string>;

  const http = () => request(app.getHttpServer());
  const patch = async (id: string, body: Record<string, unknown>) =>
    http()
      .patch(`/api/v2/production-events/${id}`)
      .set(bearer(token))
      .set('If-Match', await api.etag(id))
      .send(body);
  const stop = () =>
    api.createManual({
      unitId: world.unitA1,
      startTime: STOP_START,
      endTime: STOP_END,
      eventType: 'ProductionLoss',
    });

  async function seedCodes(): Promise<void> {
    const keys: CodeKey[] = ['MECH', 'MECH-VIBRATION', 'MECH-OLD', 'MECH-NEW'];
    for (const key of keys) codes[key] = randomUUID();
    const child = (code: CodeKey, extra: Partial<ReasonCode>) => ({
      id: codes[code],
      code,
      name: code,
      parentId: codes.MECH,
      level: 1,
      isActive: true,
      tenantId: world.tenantA,
      ...extra,
    });
    const repo = harness.dataSource.getRepository(ReasonCode);
    await repo.insert({
      id: codes.MECH,
      code: 'MECH',
      name: 'Mechanical',
      isActive: true,
      tenantId: world.tenantA,
    });
    await repo.insert([
      child('MECH-VIBRATION', {}),
      child('MECH-OLD', {
        isActive: false,
        effectiveTo: new Date('2026-11-01T00:00:00Z'),
      }),
      child('MECH-NEW', { effectiveFrom: new Date('2026-12-01T00:00:00Z') }),
    ]);
  }

  beforeAll(async () => {
    await harness.start();
    world = await seedEventWorld(harness.dataSource);
    app = await createIntegrationApp(harness, { modules: [V2Module] });
    token = signToken(app, { userId: randomUUID(), tenantId: world.tenantA });
    api = new V2EventClient(app, token);
    await seedCodes();
  });

  afterAll(async () => {
    await app?.close();
    await harness.stop();
  });

  it('coding with a retired, a future or a parent code is 422 REASON_CODE_NOT_USABLE; the leaf is 200', async () => {
    const id = await stop();
    const cases = [
      ['MECH-OLD', 'retired'],
      ['MECH-NEW', 'not_yet_effective'],
      ['MECH', 'not_leaf'],
    ] as const;
    for (const [code, reason] of cases) {
      const res = await patch(id, { reasonCodeId: codes[code] });
      expect(res.status).toBe(422);
      const body = json<RefusalBody>(res);
      expect(body.code).toBe('REASON_CODE_NOT_USABLE');
      expect(body.details).toMatchObject({
        reason,
        reasonCodeId: codes[code],
      });
      expect(body.fieldErrors[0].field).toBe('reasonCodeId');
    }
    await patch(id, { reasonCodeId: codes['MECH-VIBRATION'] }).then((res) =>
      expect(res.status).toBe(200),
    );
  });

  it('creating a stop with the parent code is 422 not_leaf', async () => {
    const res = await api.post('/api/v2/production-events', {
      unitId: world.unitA1,
      startTime: STOP_START,
      endTime: STOP_END,
      eventType: 'ProductionLoss',
      reasonCodeId: codes.MECH,
    });
    expect(res.status).toBe(422);
    expect(json<RefusalBody>(res).details.reason).toBe('not_leaf');
  });

  it('a reason split with a parent code is 422 on reasonWeights', async () => {
    const id = await stop();
    const res = await patch(id, {
      reasonWeights: [
        { reasonCodeId: codes['MECH-VIBRATION'], percent: '60' },
        { reasonCodeId: codes.MECH, percent: '40' },
      ],
    });
    expect(res.status).toBe(422);
    const body = json<RefusalBody>(res);
    expect(body.code).toBe('REASON_CODE_NOT_USABLE');
    expect(body.details).toMatchObject({
      reason: 'not_leaf',
      reasonCodeId: codes.MECH,
    });
    expect(body.fieldErrors[0].field).toBe('reasonWeights');
  });

  it('bulk code preview lists the stop under exclusions with reason reason_code_not_usable', async () => {
    const items = await insertDowntimeEvents(harness.dataSource, {
      tenantId: world.tenantA,
      unitId: world.unitA2,
      from: new Date(STOP_START),
      count: 1,
    });
    const res = await api
      .bulkCode({
        items,
        codes: { reasonCodeId: codes.MECH },
        reason: 'bulk triage',
        preview: true,
      })
      .expect(200);
    const preview = json<{ count: number; exclusions: Row[] }>(res);
    expect(preview.count).toBe(0);
    expect(preview.exclusions).toEqual([
      { eventId: items[0].eventId, reason: 'reason_code_not_usable' },
    ]);
  });

  it('GET reason codes with usableAt = 3 Nov 08:00 Tehran lists MECH-VIBRATION only (not MECH, MECH-OLD, MECH-NEW)', async () => {
    const res = await http()
      .get('/api/v2/reason-codes')
      .query({ usableAt: STOP_START, limit: 200 })
      .set(bearer(token))
      .expect(200);
    const listed = json<{ items: Array<{ code: string }> }>(res)
      .items.map((item) => item.code)
      .filter((code) => code.startsWith('MECH'));
    expect(listed).toEqual(['MECH-VIBRATION']);
  });

  it('review focus 5: retire MECH-VIBRATION after coding; a comment-only PATCH is 200, setting it again is 422 retired', async () => {
    const id = await stop();
    await patch(id, { reasonCodeId: codes['MECH-VIBRATION'] }).then((res) =>
      expect(res.status).toBe(200),
    );
    await harness.dataSource.query(
      `UPDATE reason_codes SET is_active = false, effective_to = now() WHERE id = $1`,
      [codes['MECH-VIBRATION']],
    );
    await patch(id, { description: 'Bearing noise noted' }).then((res) =>
      expect(res.status).toBe(200),
    );
    await patch(id, { reasonCodeId: world.reasonR1 }).then((res) =>
      expect(res.status).toBe(200),
    );
    const again = await patch(id, { reasonCodeId: codes['MECH-VIBRATION'] });
    expect(again.status).toBe(422);
    expect(json<RefusalBody>(again).details.reason).toBe('retired');
  });
});
