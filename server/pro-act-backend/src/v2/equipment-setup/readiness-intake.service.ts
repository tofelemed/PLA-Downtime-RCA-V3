import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { gatewayProfileOf } from '../../intake/adapters/mqtt/gateway/gateway-profile';
import { parseMqttConfig } from '../../intake/adapters/mqtt/mqtt-config';
import {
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
  /** an active gateway connection whose PLA units name the unit; null when none */
  plaConnectionId: string | null;
}

interface GatewayFacts {
  active: number;
  plaConnectionId: string | null;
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
 * through P3's own parser (`parseMqttConfig`, `gatewayProfileOf`), as the feed monitor does.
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
      gatewayFacts(manager, tenantId, unit.code),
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
    const basis = policy[0]
      ? unitLossBasis(parseLossAccounting(policy[0].body), cadence)
      : 'computed';
    const plaUnit = gateways.plaConnectionId !== null;
    return {
      basis,
      plaConnectionId: gateways.plaConnectionId,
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

/** Active gateway connections of the plant, and the first whose PLA units name the unit code. */
async function gatewayFacts(
  manager: EntityManager,
  tenantId: string,
  unitCode: string,
): Promise<GatewayFacts> {
  const rows = await manager.query<
    Array<{ id: string; config: Record<string, unknown> }>
  >(CONNECTIONS_SQL, [tenantId]);
  let active = 0;
  let plaConnectionId: string | null = null;
  for (const row of rows) {
    const units = gatewayPlaUnits(row.config);
    if (units === null) continue;
    active += 1;
    if (plaConnectionId === null && units.includes(unitCode))
      plaConnectionId = row.id;
  }
  return { active, plaConnectionId };
}

/** The PLA units of a gateway connection's profile; null for any other or an invalid configuration. */
function gatewayPlaUnits(config: Record<string, unknown>): string[] | null {
  try {
    const profile = parseMqttConfig(config).payloadProfile;
    return profile.kind === 'gateway'
      ? gatewayProfileOf(profile).monitoring.plaUnits
      : null;
  } catch {
    return null;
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
