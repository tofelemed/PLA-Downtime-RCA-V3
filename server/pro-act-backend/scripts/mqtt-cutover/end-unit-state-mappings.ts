/**
 * MQTT cutover, trap 1 (plans/MQTT_SIMPLIFICATION.md §5, owner decision 2026-12-12): once OT stops sending tag
 * measurements, an open unit state mapping would turn all later time into unknown state. This ends every open
 * `unit_state_mappings` row of one tenant at the switch instant (`effective_to = --at`), in one transaction, and writes
 * one `audit_log` entry per row (actor "System", service maintenance_script, the operator's name in the detail).
 * Database from `.env`. Recalculate the affected periods afterwards (docs/CUTOVER_RUNBOOK.md, "MQTT cutover").
 *
 *   npm run mqtt:end-unit-state-mappings -- --tenant HDPE-TRAIN --at 2026-12-20T06:00:00+03:30 --dry-run
 *   npm run mqtt:end-unit-state-mappings -- --tenant HDPE-TRAIN --at 2026-12-20T06:00:00+03:30 \
 *     --actor "<your name>" --confirm-database <db>
 *
 * A mapping that starts at or after the instant aborts the run before anything is written.
 */
import { Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AppDataSource } from '../../src/database/data-source';
import {
  auditDetail,
  CUTOVER_REASON,
  CUTOVER_SERVICE,
  CutoverArgs,
  describeMapping,
  MAPPING_ENDED_ACTION,
  OpenMapping,
  parseCutoverArgs,
  planCutover,
} from './cutover-plan';

const logger = new Logger('MqttCutover');

const TENANT_SQL = `SELECT "id" FROM "tenants" WHERE "id"::text = $1 OR "code" = $1 LIMIT 2`;

const OPEN_SQL = `SELECT m."id", m."unit_id" AS "unitId", u."code" AS "unitCode", m."version",
       m."effective_from" AS "effectiveFrom"
  FROM "unit_state_mappings" m
  JOIN "units" u ON u."tenant_id" = m."tenant_id" AND u."id" = m."unit_id"
 WHERE m."tenant_id" = $1 AND m."effective_to" IS NULL
 FOR UPDATE OF m`;

const END_SQL = `UPDATE "unit_state_mappings"
    SET "effective_to" = $3, "updated_at" = now(), "row_version" = "row_version" + 1
  WHERE "tenant_id" = $1 AND "id" = $2 AND "effective_to" IS NULL
  RETURNING "row_version" AS "rowVersion"`;

const AUDIT_SQL = `INSERT INTO "audit_log" ("tenant_id", "actor_id", "service", "action", "entity_type", "entity_id",
       "revision", "reason", "detail", "at")
VALUES ($1, NULL, '${CUTOVER_SERVICE}', '${MAPPING_ENDED_ACTION}', 'unit_state_mapping', $2, $3, $4, $5::jsonb, now())`;

async function tenantIdOf(
  manager: EntityManager,
  tenant: string,
): Promise<string> {
  const rows = await manager.query<Array<{ id: string }>>(TENANT_SQL, [tenant]);
  if (rows.length !== 1) {
    throw new Error(
      `--tenant ${tenant} matches ${rows.length} tenants; give its code or uuid`,
    );
  }
  return rows[0].id;
}

/** Ends one mapping and records it; a row ended meanwhile aborts the transaction. */
async function endMapping(
  manager: EntityManager,
  tenantId: string,
  mapping: OpenMapping,
  run: { at: Date; actor: string },
): Promise<void> {
  // UPDATE ... RETURNING answers [rows, rowCount] through TypeORM's postgres driver
  const [rows]: [Array<{ rowVersion: number }>, number] = await manager.query(
    END_SQL,
    [tenantId, mapping.id, run.at],
  );
  if (rows.length !== 1)
    throw new Error(
      `mapping ${mapping.id} is no longer open; nothing was written`,
    );
  await manager.query(AUDIT_SQL, [
    tenantId,
    mapping.id,
    rows[0].rowVersion,
    CUTOVER_REASON,
    JSON.stringify(auditDetail(mapping, run)),
  ]);
}

async function run(manager: EntityManager, args: CutoverArgs): Promise<void> {
  const tenantId = await tenantIdOf(manager, args.tenant);
  const open = await manager.query<OpenMapping[]>(OPEN_SQL, [tenantId]);
  const plan = planCutover(
    open.map((m) => ({ ...m, effectiveFrom: new Date(m.effectiveFrom) })),
    args.at,
  );
  for (const m of plan.toEnd) logger.log(describeMapping(m, args.at));
  if (plan.blocked.length > 0) {
    const ids = plan.blocked
      .map((m) => `${m.unitCode} v${m.version}`)
      .join(', ');
    throw new Error(
      `these mappings start at or after --at and cannot end there: ${ids}; nothing was written`,
    );
  }
  if (plan.toEnd.length === 0)
    return logger.log('no open unit state mapping; nothing to do');
  if (args.dryRun)
    return logger.log(
      `dry run: ${plan.toEnd.length} mapping(s) would end; nothing was written`,
    );
  for (const m of plan.toEnd)
    await endMapping(manager, tenantId, m, { at: args.at, actor: args.actor });
  logger.log(
    `${plan.toEnd.length} mapping(s) ended at ${args.at.toISOString()}; recalculate the periods from then on`,
  );
}

async function main(): Promise<void> {
  const args = parseCutoverArgs(process.argv.slice(2));
  await AppDataSource.initialize();
  try {
    const [{ db }] = await AppDataSource.query<Array<{ db: string }>>(
      'SELECT current_database() AS "db"',
    );
    logger.log(`database ${db} (${args.dryRun ? 'dry run' : 'write'})`);
    if (!args.dryRun && args.confirmDatabase !== db) {
      throw new Error(
        `--confirm-database ${args.confirmDatabase} does not match the connected database ${db}; nothing was written`,
      );
    }
    await AppDataSource.transaction((manager) => run(manager, args));
  } finally {
    await AppDataSource.destroy();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    logger.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
