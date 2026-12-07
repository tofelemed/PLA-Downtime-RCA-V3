/**
 * The demo gateway connection (contract 1.0, one per tenant): an existing active MQTT connection with the demo display
 * name is reused; `--connection` names one explicitly (it must be a gateway connection). The subscriber host creates
 * and runs the subscribe job of an active connection on its next sweep, so nothing more is needed to start consuming.
 */
import { gatewayConnectionBody, GatewayNamespace } from './demo-gateway-plan';
import {
  createUnlessDryRun,
  Outcome,
  report,
  SeedContext,
  seedKey,
} from './seed-support';

interface ConnectionRow {
  id: string;
  displayName: string;
  isActive: boolean;
  endpointConfig?: { payloadProfile?: { kind?: string } };
}

export interface ConnectionChoice {
  /** null only in a dry run that would create the connection */
  id: string | null;
  outcome: Outcome;
}

export interface ConnectionOptions {
  /** where the API reaches the broker */
  brokerUrl: string;
  namespace: GatewayNamespace;
  /** `--connection <uuid>`: an existing gateway connection of the tenant */
  requestedId: string | null;
}

const isGateway = (row: ConnectionRow) =>
  row.endpointConfig?.payloadProfile?.kind === 'gateway';

function keep(
  ctx: SeedContext,
  row: ConnectionRow,
  note?: string,
): ConnectionChoice {
  const what = `gateway connection "${row.displayName}"`;
  return {
    id: row.id,
    outcome: report(ctx, { what, status: 'kept', id: row.id, note }),
  };
}

export async function ensureGatewayConnection(
  ctx: SeedContext,
  options: ConnectionOptions,
): Promise<ConnectionChoice> {
  const rows = await ctx.client.listAll<ConnectionRow>('/api/v2/connections', {
    sourceType: 'mqtt',
  });
  const active = rows.filter((row) => row.isActive);
  const body = gatewayConnectionBody(options.brokerUrl, options.namespace);
  if (options.requestedId) {
    const given = active.find((row) => row.id === options.requestedId);
    if (!given || !isGateway(given)) {
      throw new Error(
        `connection ${options.requestedId} is not an active gateway connection of the tenant`,
      );
    }
    return keep(ctx, given, 'given on the command line');
  }
  const found = active.find((row) => row.displayName === body.displayName);
  if (found) {
    if (!isGateway(found)) {
      throw new Error(
        `connection "${found.displayName}" exists but is not a gateway connection: rename or deactivate it`,
      );
    }
    return keep(ctx, found);
  }
  const outcome = await createUnlessDryRun(
    ctx,
    `gateway connection "${body.displayName}" on ${options.namespace.topicPrefix}/#`,
    async () => {
      const { body: created } = await ctx.client.write<ConnectionRow>(
        'POST',
        '/api/v2/connections',
        { ...body, isActive: true },
        {
          idempotencyKey: seedKey([
            ctx.tenantId,
            'connection',
            body.displayName,
            JSON.stringify(body.endpointConfig),
          ]),
        },
      );
      return { id: created.id };
    },
  );
  return { id: outcome.id, outcome };
}
