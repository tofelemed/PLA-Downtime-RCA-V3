import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { parseMqttConfig } from '../../intake/adapters/mqtt/mqtt-config';
import {
  LossAccountingPolicy,
  LossBasis,
  parseLossAccounting,
  unitLossBasis,
} from '../../periods/loss-accounting-policy';
import { cadenceRowAt } from './readiness-cadence';
import {
  cadenceCheck,
  CodeMappingCounts,
  codeMappingCheck,
  messageTypesCheck,
} from './readiness-intake-checks';
import { ReadinessStore } from './readiness-store';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';
import { ReadinessCheckView } from './readiness-v2.view';

/** What the intake checks found: the checks, the unit's basis at `from` and the gateway that sends its PLA. */
export interface IntakeFacts {
  checks: ReadinessCheckView[];
  basis: LossBasis;
  /** the first active gateway connection when the unit's loss accounting is declared; null otherwise */
  plaConnectionId: string | null;
}

interface GatewayFacts {
  active: number;
  /** the first active gateway connection (by creation), null when none */
  firstId: string | null;
}

const CONNECTIONS_SQL = `SELECT "id", "endpoint_config" AS "config" FROM "integration_connections"
  WHERE "tenant_id" = $1 AND "source_type" = 'mqtt' AND "is_active" ORDER BY "created_at", "id"`;

const LOSS_POLICY_SQL = `SELECT "body" FROM "accounting_policies"
  WHERE "tenant_id" = $1 AND "policy_kind" = 'loss_accounting' AND "approved_at" IS NOT NULL
    AND ("unit_id" = $2 OR "unit_id" IS NULL) AND "effective_from" <= $3
    AND ("effective_to" IS NULL OR "effective_to" > $3)
  ORDER BY "unit_id" NULLS LAST, "version" DESC LIMIT 1`;

const SIGNALS_SQL = `SELECT count(*)::int AS "n" FROM "signals"
  WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "effective_from" <= $3
    AND ("effective_to" IS NULL OR "effective_to" >= $4)`;

// open gateway mapping items linked to the unit's events in the window (P3: `detail.canonicalEventId`)
const MAPPING_SQL = `SELECT x."error_code"::text AS "code", count(*)::int AS "n"
  FROM "ingestion_exceptions" x
  JOIN "production_events" e ON e."tenant_id" = x."tenant_id" AND e."id"::text = x."detail" ->> 'canonicalEventId'
 WHERE x."tenant_id" = $1 AND x."state" = 'open'
   AND x."error_code" IN ('unknown_code', 'unknown_equipment', 'unknown_product')
   AND e."unit_id" = $2 AND e."start_time" < $4 AND (e."end_time" IS NULL OR e."end_time" > $3)
 GROUP BY x."error_code"`;

/**
 * The intake checks of readiness (7.8, R9): `cadence`, `message_types` and `code_mapping`. Gateway connections are read
 * through P3's own parser (`parseMqttConfig`). A unit counts as a PLA unit when an active gateway connection exists
 * and the unit's approved loss accounting is declared (the connection's own PLA unit list went with the feed
 * monitor, 12 Dec 2026): the gateway sends PLA for every unit whose code it names in a message.
 */
@Injectable()
export class ReadinessIntakeService {
  constructor(private readonly store: ReadinessStore) {}

  async read(
    context: RequestContext,
    query: EquipmentReadinessQueryDto,
    unit: { id: string; code: string },
  ): Promise<IntakeFacts> {
    const tenantId = requireTenantId(context);
    const manager = this.store.manager;
    const from = new Date(query.from);
    const rowAt = await cadenceRowAt(manager, { tenantId, unitId: unit.id });
    const cadence = rowAt(from);
    const [gateways, policy, signals, counts] = await Promise.all([
      gatewayFacts(manager, tenantId),
      manager.query<Array<{ body: unknown }>>(LOSS_POLICY_SQL, [
        tenantId,
        unit.id,
        from,
      ]),
      manager.query<Array<{ n: number }>>(SIGNALS_SQL, [
        tenantId,
        unit.id,
        from,
        new Date(query.to),
      ]),
      mappingCounts(manager, { tenantId, unitId: unit.id, query }),
    ]);
    const parsed = policy[0] ? parseLossAccounting(policy[0].body) : null;
    const basis = parsed ? unitLossBasis(parsed, cadence) : 'computed';
    const plaUnit = gateways.active > 0 && declaresLoss(parsed);
    return {
      basis,
      plaConnectionId: plaUnit ? gateways.firstId : null,
      checks: [
        cadenceCheck({ cadence, plaUnit }),
        messageTypesCheck({
          basis,
          gateways: gateways.active,
          plaUnit,
          signals: signals[0]?.n ?? 0,
        }),
        codeMappingCheck(counts),
      ],
    };
  }
}

/** Whether the unit's approved loss accounting declares its losses (before the cadence row is checked). */
function declaresLoss(policy: LossAccountingPolicy | null): boolean {
  return policy?.lossBasis === 'declared';
}

/** Active gateway connections of the plant, and the first of them (by creation). */
async function gatewayFacts(
  manager: EntityManager,
  tenantId: string,
): Promise<GatewayFacts> {
  const rows = await manager.query<
    Array<{ id: string; config: Record<string, unknown> }>
  >(CONNECTIONS_SQL, [tenantId]);
  const gateways = rows.filter((row) => isGatewayConfig(row.config));
  return { active: gateways.length, firstId: gateways[0]?.id ?? null };
}

/** Whether a stored configuration is a valid gateway connection. */
function isGatewayConfig(config: Record<string, unknown>): boolean {
  try {
    return parseMqttConfig(config).payloadProfile.kind === 'gateway';
  } catch {
    return false;
  }
}

async function mappingCounts(
  manager: EntityManager,
  scope: {
    tenantId: string;
    unitId: string;
    query: EquipmentReadinessQueryDto;
  },
): Promise<CodeMappingCounts> {
  const rows = await manager.query<Array<{ code: string; n: number }>>(
    MAPPING_SQL,
    [
      scope.tenantId,
      scope.unitId,
      new Date(scope.query.from),
      new Date(scope.query.to),
    ],
  );
  const count = (code: string) => rows.find((row) => row.code === code)?.n ?? 0;
  return {
    unknown_code: count('unknown_code'),
    unknown_equipment: count('unknown_equipment'),
    unknown_product: count('unknown_product'),
  };
}
