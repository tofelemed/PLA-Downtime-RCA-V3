/**
 * Guide lesson 9 / E2E §10–12, configured by the integration administrator (Mina): the MQTT gateway connection
 * (P4 4.11a) and the running subscription. No signals or unit-state mapping since the `measurement` topic was
 * removed (12 Dec 2026): the gateway sends only `pla` and `downtime`. The subscriber host creates the subscribe job
 * of an active connection on its next sweep; this step waits for it and starts it when it is not running.
 */
import { setTimeout as sleep } from 'timers/promises';
import {
  ConnectionListRow,
  overlappingConnections,
} from './integration-supersede';
import {
  brokerSettings,
  CONNECTION_NAME,
  connectionBody,
} from './train-catalog-setup';
import { known, TrainContext } from './train-context';

type ConnectionRow = ConnectionListRow;

const SUPERSEDED_REASON =
  'Superseded by the HDPE-TRAIN MQTT gateway (P4 4.11b)';

interface JobRow {
  id: string;
  state: string;
}

const JOB_WAIT_SECONDS = 60;

/** An older active connection on the gateway topics would store each message twice: Mina switches it off. */
async function retireOverlapping(
  ctx: TrainContext,
  rows: readonly ConnectionRow[],
): Promise<void> {
  for (const row of overlappingConnections(rows, CONNECTION_NAME)) {
    ctx.tally.add(
      'older gateway-topic connections switched off',
      1,
      0,
      row.displayName,
    );
    if (ctx.dryRun) continue;
    await ctx
      .as('mina')
      .call(
        'PATCH',
        `/v2/connections/${row.id}`,
        { isActive: false },
        { command: `${SUPERSEDED_REASON}: ${row.id}`, ifMatch: row.rowVersion },
      );
  }
}

async function ensureConnection(ctx: TrainContext): Promise<void> {
  const mina = ctx.as('mina');
  const rows = await mina.listAll<ConnectionRow>('/v2/connections', {
    sourceType: 'mqtt',
  });
  await retireOverlapping(ctx, rows);
  const found = rows.find((row) => row.displayName === CONNECTION_NAME);
  if (found) {
    ctx.ids.connectionId = found.id;
    ctx.tally.kept('mqtt connection');
    return;
  }
  const broker = brokerSettings();
  ctx.tally.add('mqtt connection', 1, 0, broker.url);
  if (ctx.dryRun) return;
  const created = await mina.post<ConnectionRow>(
    '/v2/connections',
    connectionBody(broker),
    `connection ${CONNECTION_NAME}`,
  );
  ctx.ids.connectionId = created.id;
}

async function subscribeJob(
  ctx: TrainContext,
  connectionId: string,
): Promise<JobRow | null> {
  for (let second = 0; second < JOB_WAIT_SECONDS; second += 2) {
    const jobs = await ctx
      .as('mina')
      .listAll<JobRow>('/v2/ingestion-jobs', { connectionId });
    if (jobs.length > 0) return jobs[0];
    if (ctx.dryRun) return null;
    await sleep(2000);
  }
  return null;
}

async function ensureSubscription(ctx: TrainContext): Promise<void> {
  const connectionId = ctx.ids.connectionId;
  if (!known(ctx, connectionId, 'MQTT connection')) return;
  const job = await subscribeJob(ctx, connectionId);
  if (!job) {
    ctx.tally.add(
      'subscription',
      0,
      0,
      'no subscribe job yet: is the worker running?',
    );
    return;
  }
  if (job.state === 'running' || job.state === 'draining') {
    ctx.tally.kept('subscription');
    return;
  }
  const action = job.state === 'paused' ? 'resume' : 'start';
  ctx.tally.add('subscription', 1, 0, `${action} from ${job.state}`);
  if (ctx.dryRun) return;
  await ctx
    .as('mina')
    .post(
      `/v2/ingestion-jobs/${job.id}/${action}`,
      { reason: 'Commissioning of the Extruder1 MQTT intake' },
      `${action} job ${job.id}`,
    );
}

export async function seedIntegration(ctx: TrainContext): Promise<void> {
  if (!known(ctx, ctx.ids.unitId, 'unit Extruder1')) return;
  await ensureConnection(ctx);
  await ensureSubscription(ctx);
}
