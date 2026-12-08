import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { V2Module } from '../../src/v2/v2.module';
import { IntegrationHarness } from './harness';
import { EventWorld, seedEventWorld } from './support/seed-event-world';
import { bearer, createIntegrationApp, signToken } from './support/test-app';

const PER_PLANT = 'VerificationChecklistCodePerPlant1795400200000';

/**
 * P7 7.6 (D12, D-P7-5): verification checklist codes are unique per plant, any case. Two plants may both use
 * CHK-01; one plant may not use it twice. The migration's `down` refuses while two plants share a code. The rows
 * this spec creates are deleted at the end (they would block a later full revert).
 */
describe('verification checklist codes per plant (7.6, D12)', () => {
  const harness = new IntegrationHarness();
  let app: INestApplication;
  let world: EventWorld;
  const tokens = { a: '', b: '' };

  const http = () => request(app.getHttpServer());
  const create = (token: string, code: string) =>
    http()
      .post('/api/v2/verification-checklists')
      .set(bearer(token))
      .set('Idempotency-Key', randomUUID())
      .send({ code, name: `Checklist ${code}` });
  const executed = async (name: string): Promise<boolean> => {
    const [row] = await harness.dataSource.query<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM migrations WHERE name = $1`,
      [name],
    );
    return row.n > 0;
  };

  beforeAll(async () => {
    await harness.start();
    world = await seedEventWorld(harness.dataSource);
    app = await createIntegrationApp(harness, { modules: [V2Module] });
    const token = (tenantId: string) =>
      signToken(app, { userId: randomUUID(), tenantId, role: 'TenantAdmin' });
    tokens.a = token(world.tenantA);
    tokens.b = token(world.tenantB);
  });

  afterAll(async () => {
    await harness.dataSource.query(
      `DELETE FROM verification_status_codes WHERE lower(code) = 'chk-01'`,
    );
    await app?.close();
    await harness.stop();
  });

  it('two plants may both use checklist code CHK-01; one plant twice (chk-01) is 409 MASTER_DATA_CODE_EXISTS (D12)', async () => {
    await create(tokens.a, 'CHK-01').expect(201);
    await create(tokens.b, 'CHK-01').expect(201);
    const twice = await create(tokens.a, 'chk-01').expect(409);
    expect((twice.body as { code: string }).code).toBe(
      'MASTER_DATA_CODE_EXISTS',
    );
    await expect(
      harness.dataSource.query(
        `INSERT INTO verification_status_codes (code, name, tenant_id) VALUES ('Chk-01', 'x', $1)`,
        [world.tenantA],
      ),
    ).rejects.toThrow(/UQ_verification_status_codes_tenant_code/);
  });

  it('migration down refuses while two plants share a code, naming it', async () => {
    expect(await executed(PER_PLANT)).toBe(true);
    const revertThrough = async (name: string) => {
      while (await executed(name)) {
        await harness.dataSource.undoLastMigration({ transaction: 'all' });
      }
    };
    await expect(revertThrough(PER_PLANT)).rejects.toThrow(
      'checklist codes shared by plants: chk-01',
    );
    expect(await executed(PER_PLANT)).toBe(true);
  });
});
