import { ReplayService } from '../../src/intake/replay/replay.service';
import { TOPIC } from '../fixtures/mqtt/gateway';
import { GatewayWorld } from './support/gateway-world';

const STOP = 'downtime:MRN-HDPE-EXT1-DT-20261103T1205Z';

/**
 * Plan 1.5 T06 on a gateway connection (P8 8.1a: the PI frame path is gone): an unknown unit is quarantined, the
 * plant binds the code, and two replays yield exactly one canonical event while the raw rows keep every delivery.
 * The cases build on each other in order.
 */
describe('intake quarantine and replay (plan 1.5, gateway connection)', () => {
  const env = new GatewayWorld();
  let exceptionId = '';

  beforeAll(() => env.start(), 600_000);
  afterAll(() => env.stop());

  const runReplays = () => env.app.get(ReplayService).runPending('test-runner');
  const replayRun = async (id: string) =>
    (await env.get(`replay-runs/${id}`).expect(200)).body as {
      state: string;
      counts: Record<string, number>;
    };

  it('an unknown unit code is quarantined as unknown_unit', async () => {
    await env.deliver(TOPIC.downtime, env.fresh(4, { unit_code: 'EXT1' }));

    const [exception] = await env.openExceptions('unknown_unit');
    expect(exception).toMatchObject({
      connection_id: env.connection,
      source_object_id: STOP,
    });
    exceptionId = exception.id;
    expect(await env.events(STOP)).toEqual([]);
  });

  it('needs a replay role and the caller tenant', async () => {
    const body = { action: 'replay', reason: 'x' };
    await env
      .post(`ingestion-exceptions/${exceptionId}/resolve`, body, env.analyst)
      .expect(403);
    await env
      .post(`ingestion-exceptions/${exceptionId}/resolve`, body, env.adminB)
      .expect(404);
    await env
      .post(
        `connections/${env.connection}/replays`,
        { reason: 'x' },
        env.adminB,
      )
      .expect(404);
  });

  it('after the alias is bound, two replays yield exactly one event; raw rows keep every delivery', async () => {
    await env
      .post(`connections/${env.connection}/code-aliases`, {
        field: 'unit',
        sourceCode: 'EXT1',
        targetCode: 'Extruder1',
      })
      .expect(201);
    const first = await env
      .post(`ingestion-exceptions/${exceptionId}/resolve`, {
        action: 'replay',
        reason: 'alias bound',
      })
      .expect(202);
    await runReplays();
    const second = await env
      .post(`connections/${env.connection}/replays`, {
        reason: 'again',
        sourceObjectIds: [STOP],
      })
      .expect(202);
    await runReplays();

    const runOne = (first.body as { jobId: string }).jobId;
    const runTwo = (second.body as { jobId: string }).jobId;
    expect(await replayRun(runOne)).toMatchObject({
      state: 'completed',
      counts: { objects: 1, normalized: 1 },
    });
    expect(await replayRun(runTwo)).toMatchObject({
      state: 'completed',
      counts: { objects: 1 },
    });
    const events = await env.events(STOP);
    expect(events).toHaveLength(1);
    expect(events[0].unit_id).toBe(env.extruder1);
    const [exception] = await env.rows<{
      state: string;
      replay_run_id: string;
    }>(`SELECT state, replay_run_id FROM ingestion_exceptions WHERE id = $1`, [
      exceptionId,
    ]);
    expect(exception).toEqual({ state: 'resolved', replay_run_id: runOne });
    const raws = await env.rows<{
      id: string;
      replay_run_id: string | null;
      original_raw_id: string | null;
    }>(
      `SELECT id, replay_run_id, original_raw_id FROM raw_observations
        WHERE source_object_id = $1 ORDER BY received_at, id`,
      [STOP],
    );
    expect(raws.map((raw) => raw.replay_run_id)).toEqual([
      null,
      runOne,
      runTwo,
    ]);
    expect(raws.slice(1).map((raw) => raw.original_raw_id)).toEqual([
      raws[0].id,
      raws[0].id,
    ]);
  });
});
