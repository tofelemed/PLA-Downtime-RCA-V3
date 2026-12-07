/**
 * Demo MQTT seeder (demo data only, isolated from product code): everything a contract 1.0 gateway feed needs to
 * land in ONE tenant instead of the quarantine, created through the public v2 API (validation, audit and idempotency
 * apply). Legacy intake (attribute mappings, interval-event / measurement JSON profiles) is off since P3, so the
 * feed is one gateway-profile connection. Idempotent: a re-run reports every piece as "kept".
 *
 *   npm run db:seed-demo-mqtt -- --tenant <uuid> [--dry-run] [--unit <uuid|code>] [--connection <uuid>]
 *       [--broker-url mqtt://mqtt:1883]
 *   npm run db:seed-demo-mqtt -- --demo-plant      # the demo manager account's own tenant
 *
 * What it seeds, in order: the unit the feed reports on (`--unit`, a unit coded `Extruder1`, or the demo unit), the
 * reason / impact / OEE codes its stops name, the gateway connection (topic prefix `proact/demo/t<tenant>`, event ids
 * `DEMO-T<TENANT>-…`; the subscriber host starts it within its next sweep) and the two measurement signals bound to
 * it. `npm run db:seed-demo-showcase -- --demo-plant --only integration` then publishes a feed snapshot to it.
 *
 * Env: PROACT_API_URL (default http://localhost:$PORT from .env), DEMO_SEED_EMAIL / DEMO_SEED_PASSWORD (default the
 * demo manager of `db:seed-demo-users`), DEMO_MQTT_SUBSCRIBER_URL (where the API reaches the broker; default the
 * Compose broker's anonymous listener `mqtt://mqtt:1883`, overridden by `--broker-url`).
 */
import { Logger } from '@nestjs/common';
import * as dotenv from 'dotenv';
import {
  CliArgs,
  parseCliArgs,
  stringFlag,
  tenantFlag,
} from '../../src/common/cli/cli-args';
import { DemoApiClient } from '../demo-valuation/api-client';
import {
  DEFAULT_SUBSCRIBER_BROKER_URL,
  gatewayNamespaceOf,
} from './demo-gateway-plan';
import { ensureCodes } from './seed-codes';
import { ensureGatewayConnection } from './seed-connections';
import { ensureUnit } from './seed-placement';
import { ensureSignals } from './seed-signals';
import { Outcome, SeedContext, summarize } from './seed-support';

dotenv.config();

const logger = new Logger('DemoMqttSeed');

const DEMO_EMAIL = 'manager@acme.com';
const DEMO_PASSWORD = 'demo123';

function apiUrl(): string {
  const explicit = process.env.PROACT_API_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  if (!process.env.PORT) {
    throw new Error('set PROACT_API_URL or PORT (the API port) in the env');
  }
  return `http://localhost:${process.env.PORT}`;
}

/** The tenant to seed: `--tenant <uuid>`, or null for `--demo-plant` (the demo account's own tenant). */
function requestedTenant(args: CliArgs): string | null {
  const tenant = tenantFlag(args);
  if (tenant && args.flags['demo-plant'] === true) {
    throw new Error('give either --tenant <uuid> or --demo-plant, not both');
  }
  if (tenant) return tenant;
  if (args.flags['demo-plant'] === true) return null;
  throw new Error(
    'refusing to run without a tenant: pass --tenant <uuid> or --demo-plant',
  );
}

/** A logged-in client scoped to the requested tenant (or the account's own one). */
async function login(
  requested: string | null,
  dryRun: boolean,
): Promise<SeedContext> {
  const client = new DemoApiClient(apiUrl());
  const ownTenant = await client.login({
    email: process.env.DEMO_SEED_EMAIL ?? DEMO_EMAIL,
    password: process.env.DEMO_SEED_PASSWORD ?? DEMO_PASSWORD,
  });
  const tenantId = requested ?? ownTenant;
  if (!tenantId) throw new Error('the seed account has no tenant');
  client.useTenant(tenantId);
  return { client, tenantId, dryRun, logger };
}

async function seed(ctx: SeedContext, args: CliArgs): Promise<Outcome[]> {
  const unit = await ensureUnit(ctx, stringFlag(args, 'unit'));
  const codes = await ensureCodes(ctx);
  const namespace = gatewayNamespaceOf(ctx.tenantId);
  const connection = await ensureGatewayConnection(ctx, {
    brokerUrl:
      stringFlag(args, 'broker-url') ??
      process.env.DEMO_MQTT_SUBSCRIBER_URL ??
      DEFAULT_SUBSCRIBER_BROKER_URL,
    namespace,
    requestedId: stringFlag(args, 'connection'),
  });
  const signals = await ensureSignals(ctx, {
    connectionId: connection.id,
    unitId: unit.id,
    sourcePath: `${namespace.topicPrefix}/measurement/${unit.code}`,
  });
  return [unit.outcome, ...codes, connection.outcome, ...signals];
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  const dryRun = args.flags['dry-run'] === true;
  const ctx = await login(requestedTenant(args), dryRun);
  const namespace = gatewayNamespaceOf(ctx.tenantId);
  logger.log(
    `${dryRun ? '[dry run] ' : ''}tenant ${ctx.tenantId}: gateway feed on ${namespace.topicPrefix}/#, ` +
      `event ids ${namespace.eventIdPrefix}…`,
  );
  const outcomes = await seed(ctx, args);
  logger.log(`demo MQTT seed: ${summarize(outcomes)}`);
  if (!dryRun) {
    logger.log(
      'next: npm run db:seed-demo-showcase -- --demo-plant --only integration (publishes a contract 1.0 snapshot)',
    );
  }
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
