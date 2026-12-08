import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  anonymousContext,
  RequestContext,
} from '../../src/common/context/request-context';
import { AdapterRegistry } from '../../src/intake/adapters/adapter-registry';
import { IntakeModule } from '../../src/intake/intake.module';
import { IngestionJobsService } from '../../src/intake/jobs/ingestion-jobs.service';
import { IntegrationHarness } from './harness';
import { FakeAdapter } from './support/fake-adapter';
import { insertConnection } from './support/intake-fixtures';
import { createIntegrationApp } from './support/test-app';

/**
 * Plan 1.5 job lifecycle (ING02). The pull runner went with the PI connector (P8 8.1a, I14 moot): jobs are
 * still created, started, stopped and drained, and every change is audited; subscriptions are hosted by
 * the MQTT subscriber host (`mqtt-subscriber-*.int-spec.ts`).
 */
describe('ingestion jobs (plan 1.5, without the pull runner)', () => {
  const harness = new IntegrationHarness();
  let app: INestApplication;
  let jobs: IngestionJobsService;
  let context: RequestContext;
  let connectionId: string;
  const tenantId = randomUUID();
  const rows = <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
    harness.dataSource.query<T[]>(sql, params);

  beforeAll(async () => {
    await harness.start();
    app = await createIntegrationApp(harness, { modules: [IntakeModule] });
    app.get(AdapterRegistry).register(new FakeAdapter());
    jobs = app.get(IngestionJobsService);
    context = {
      ...anonymousContext('jobs-test'),
      tenantId,
      userId: randomUUID(),
    };
    connectionId = await insertConnection(harness.dataSource, tenantId);
  });

  afterAll(async () => {
    await app?.close();
    await harness.stop();
  });

  const startJob = async (scope: Record<string, unknown>) =>
    (await jobs.create(context, connectionId, { scope, start: true })).id;
  const actions = async (id: string) =>
    (
      await rows<{ action: string }>(
        `SELECT action FROM ingestion_job_transitions WHERE job_id = $1 ORDER BY created_at, action`,
        [id],
      )
    ).map((row) => row.action);

  it('start makes the job due by the database clock (no host/container clock dependency)', async () => {
    const id = await startJob({ case: 'due' });

    const [row] = await rows<{ due: boolean; state: string }>(
      `SELECT next_run_at <= now() AS due, state FROM ingestion_jobs WHERE id = $1`,
      [id],
    );
    expect(row).toEqual({ due: true, state: 'running' });
    expect(await actions(id)).toEqual(['create', 'start']);
  });

  it('stop and drain change the state and are audited; an invalid transition is 409', async () => {
    const stopped = await startJob({ case: 'stop' });
    expect(
      await jobs.command(context, stopped, 'stop', 'maintenance'),
    ).toMatchObject({ state: 'stopped' });
    expect(await actions(stopped)).toEqual(['create', 'start', 'stop']);
    await expect(jobs.command(context, stopped, 'drain')).rejects.toMatchObject(
      { response: { code: 'INVALID_TRANSITION' } },
    );

    const drained = await startJob({ case: 'drain' });
    expect(await jobs.command(context, drained, 'drain')).toMatchObject({
      state: 'draining',
    });
    expect(await actions(drained)).toEqual(['create', 'start', 'drain']);
  });
});
