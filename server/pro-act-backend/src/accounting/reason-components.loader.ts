import { EntityManager } from 'typeorm';
import { LossEvent } from '../domain/accounting/accounting.types';
import {
  CodeVersionRef,
  eventReasonIds,
  OeeRuleRef,
  ReasonFacts,
  resolveComponents,
  ResolvedComponents,
} from './reason-components-as-of';

// tenant-strict (D02): a shared code (tenant_id null) or another plant's code is not the plant's
const PLANT_CODES_SQL = `SELECT "id", "default_oee_component"::text AS "component"
  FROM "reason_codes" WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[]) ORDER BY "id"`;

const OEE_RULES_SQL = `SELECT "id", "rule_kind"::text AS "ruleKind", "source_code_id" AS "sourceCodeId", "version",
       "target_value" AS "targetValue", "effective_from" AS "effectiveFrom", "effective_to" AS "effectiveTo"
  FROM "code_mapping_rules"
  WHERE "tenant_id" = $1 AND "rule_kind" = 'reason_to_oee' AND "source_code_id" = ANY($2::uuid[])
  ORDER BY "source_code_id", "version"`;

const CODE_VERSIONS_SQL = `SELECT "code_id" AS "codeId", "version", "snapshot"->>'defaults.oeeComponent' AS "component",
       "effective_from" AS "effectiveFrom", "effective_to" AS "effectiveTo"
  FROM "code_versions"
  WHERE "tenant_id" = $1 AND "library" = 'reason' AND "code_id" = ANY($2::uuid[])
  ORDER BY "code_id", "version"`;

const USER_SET_SQL = `SELECT "id" FROM "production_events"
  WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[])
    AND "classification_basis"->'oeeComponent'->>'source' = 'user'`;

/** Every reason id the period's events cut declared shares by. */
export function referencedReasonIds(events: readonly LossEvent[]): string[] {
  return [...new Set(events.flatMap(eventReasonIds))].sort();
}

async function readFacts(
  manager: EntityManager,
  tenantId: string,
  events: readonly LossEvent[],
): Promise<ReasonFacts> {
  const ids = referencedReasonIds(events);
  const single = events
    .filter((e) => eventReasonIds(e).length === 1)
    .map((e) => e.eventId);
  const plant: Array<{ id: string; component: string | null }> =
    await manager.query(PLANT_CODES_SQL, [tenantId, ids]);
  const rules: OeeRuleRef[] = await manager.query(OEE_RULES_SQL, [
    tenantId,
    ids,
  ]);
  const versions: CodeVersionRef[] = await manager.query(CODE_VERSIONS_SQL, [
    tenantId,
    ids,
  ]);
  const userSet: Array<{ id: string }> =
    single.length > 0
      ? await manager.query(USER_SET_SQL, [tenantId, single])
      : [];
  return {
    plantCodes: new Map(plant.map((row) => [row.id, row.component])),
    rules,
    versions,
    userSetEvents: new Set(userSet.map((row) => row.id)),
  };
}

/**
 * Declared mode (D02): the loss component of every (event, reason) pair the period's events name, as of each
 * event's start — the user's override on a single-reason event, else the `reason_to_oee` rule in force, else the
 * code version's default in force. A code that is not the plant's names none and is listed in `notPlantCodes`.
 * Four bulk queries, whatever the number of events.
 */
export async function loadReasonComponents(
  manager: EntityManager,
  tenantId: string,
  events: readonly LossEvent[],
): Promise<ResolvedComponents> {
  if (referencedReasonIds(events).length === 0)
    return { reasonComponents: {}, notPlantCodes: [] };
  return resolveComponents(events, await readFacts(manager, tenantId, events));
}
