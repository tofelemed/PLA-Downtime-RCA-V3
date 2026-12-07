/**
 * Integration console activity on the contract 1.0 feed: checks that the demo gateway connection (scripts/demo-mqtt)
 * has a running subscribe job, publishes the morning feed snapshot (measurement batches, a heartbeat and one closed
 * stop; `seed-hdpe-telemetry.ts`) and, when the connection has no quarantined message yet, publishes one malformed
 * message for the Quarantine tab. Nothing is started or reconfigured here. Legacy intake is off since P3, so the
 * legacy events / measurements connections are no longer used.
 */
import { setTimeout as sleep } from 'timers/promises';
import {
  GATEWAY_CONNECTION_NAME,
  gatewayNamespaceOf,
  poisonMessage,
} from '../demo-mqtt/demo-gateway-plan';
import { publishGatewayMessages } from './gateway-publisher';
import { ShowcaseContext } from './showcase-context';
import { seedHdpeTelemetry } from './seed-hdpe-telemetry';

interface ConnectionRow {
  id: string;
  displayName: string;
  isActive: boolean;
}

interface JobRow {
  id: string;
  state: string;
}

const MISSING =
  'Demo gateway connection missing: run npm run db:seed-demo-mqtt -- --demo-plant before the integration step';

async function quarantinedPoison(
  ctx: ShowcaseContext,
  connectionId: string,
  topic: string,
): Promise<boolean> {
  const rows = await ctx
    .as('managers', 0)
    .listAll<{ sourceObjectId: string | null }>('/v2/ingestion-exceptions', {
      connectionId,
      errorCode: 'not_json',
    });
  return rows.some((row) => row.sourceObjectId === topic);
}

async function ensureQuarantineExample(
  ctx: ShowcaseContext,
  connectionId: string,
): Promise<void> {
  const poison = poisonMessage(gatewayNamespaceOf(ctx.tenantId));
  if (await quarantinedPoison(ctx, connectionId, poison.topic)) {
    ctx.tally.kept('quarantined messages');
    return;
  }
  await publishGatewayMessages([poison]);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (await quarantinedPoison(ctx, connectionId, poison.topic)) {
      ctx.tally.created('quarantined messages');
      return;
    }
    await sleep(1000);
  }
  throw new Error('Demo malformed MQTT message did not reach quarantine');
}

export async function seedIntegration(ctx: ShowcaseContext): Promise<void> {
  const admin = ctx.as('managers', 0);
  const connections = await admin.listAll<ConnectionRow>('/v2/connections');
  const connection = connections.find(
    (row) => row.displayName === GATEWAY_CONNECTION_NAME && row.isActive,
  );
  if (!connection) {
    if (!ctx.dryRun) throw new Error(MISSING);
    ctx.tally.add('mqtt connections', 0, 0, MISSING);
    return;
  }
  const jobs = await admin.listAll<JobRow>('/v2/ingestion-jobs', {
    connectionId: connection.id,
  });
  const running = jobs.some((job) => job.state === 'running');
  if (!running && !ctx.dryRun)
    throw new Error(
      `Demo MQTT subscriber is not running: ${connection.displayName}`,
    );
  ctx.tally.add(
    'mqtt connections',
    0,
    1,
    `${connection.displayName}: ${running ? 'running' : 'NOT running'}`,
  );
  if (ctx.dryRun) return;
  await seedHdpeTelemetry(ctx, connection.id);
  await ensureQuarantineExample(ctx, connection.id);
}
