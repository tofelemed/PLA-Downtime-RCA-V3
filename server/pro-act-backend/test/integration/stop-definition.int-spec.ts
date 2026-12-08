import { randomUUID } from 'crypto';
import { EntityManager } from 'typeorm';
import type { LossEvent } from '../../src/domain/accounting/accounting.types';
import {
  isFunctionalFailure,
  isStopOccurrence,
  STOP_CANDIDATE_SQL,
  STOP_OCCURRENCE_SQL,
  UNPLANNED_STOP_SQL,
} from '../../src/domain/reliability/stop-definition';
import { BACKLOG_STOP } from '../../src/notifications/downtime-alerts';
import {
  REFRESH_STATEMENTS,
  RESOLUTION_STATEMENTS,
} from '../../src/notifications/work-item-resolution-sql';
import { plantPolicyTemplates } from '../../src/policies/plant-policy-seeds';
import { stopCodingCounts } from '../../src/reconciliation/coding-gate.loader';
import { IntegrationHarness } from './harness';
import { HdpePlant, seedHdpePlant } from './support/hdpe-plant';
import { approvedPlantRules } from './support/plant-rules';
import { seedEventWorld } from './support/seed-event-world';

const TEHRAN_OFFSET_MS = 3.5 * 3_600_000;
/** Tehran wall time on 3 Nov 2026 (seconds allowed) → UTC instant */
const tehran = (hhmmss: string) =>
  new Date(Date.parse(`2026-11-03T${hhmmss}Z`) - TEHRAN_OFFSET_MS);
const DAY_3NOV = { from: tehran('06:00:00'), to: tehran('18:00:00') };
const RESOLVE_AT = tehran('21:00:00');
const MICRO_POLICY = {
  microStopSeconds: 60,
  tripReasonCodes: ['TRIP'],
  microStopSecondsByAssetClass: { pump: 120 },
};

interface StopSpec {
  start: string;
  end: string | null;
  scheduleClass?: string;
  impactMode?: string;
  coded?: boolean;
  failureMode?: string;
  failureSeverity?: string;
  reasonId?: string;
  assetId?: string;
}

interface EventRow {
  id: string;
  occurrence_id: string;
  start_time: Date;
  end_time: Date | null;
  impact_mode: string;
  schedule_class: string;
  failure_mode: string | null;
  failure_severity: string | null;
  reason_code: string | null;
  asset_type: string | null;
}

/**
 * D-P7-4 (7.5, D10 / D14) on real Postgres: Extruder1 with the six stops of the fixture (S1 unplanned 08:00–10:00
 * coded, overheating, critical · S2 unknown 11:00–11:30 · S3 planned 12:00–13:00 coded · S4 14:00:00–14:00:40
 * micro · S5 fractional 0.3 15:00–16:00 · S6 unknown 16:00–16:10, electrical, degraded) and the plant's approved
 * `oee_policy` template (micro-stop threshold 60 s). The coding gate, the reminder backlog, its resolution and
 * refresh and the failure view count the same stops; the SQL micro rule keeps what `isStopOccurrence` keeps.
 */
describe('one stop and one failure definition (D-P7-4)', () => {
  const harness = new IntegrationHarness();
  let plant: HdpePlant;
  let manager: EntityManager;
  let coded: string;
  let trip: string;
  let pump: string;
  const ids: Record<string, string> = {};

  const sql = <T>(query: string, params: unknown[] = []) =>
    manager.query<T>(query, params);

  const insertStop = async (
    name: string,
    spec: StopSpec,
    target: HdpePlant = plant,
  ) => {
    const id = randomUUID();
    ids[name] = id;
    const isCoded = spec.coded ?? Boolean(spec.reasonId);
    await sql(
      `INSERT INTO production_events
         (id, unit_id, tenant_id, start_time, end_time, source, event_type, physical_type, schedule_class,
          oee_component, impact_mode, impact_fraction, physical_state, coding_state, status, reason_code_id,
          failure_mode, failure_severity, asset_id)
       VALUES ($1, $2, $3, $4, $5, 'Manual', 'ProductionLoss', 'downtime', $6, 'availability', $7, $8, $9, $10,
               'Open', $11, $12, $13, $14)`,
      [
        id,
        target.extruder1Id,
        target.tenantId,
        tehran(spec.start),
        spec.end === null ? null : tehran(spec.end),
        spec.scheduleClass ?? 'unplanned',
        spec.impactMode ?? 'full_stop',
        spec.impactMode === 'fractional' ? '0.3' : null,
        spec.end === null ? 'open' : 'closed',
        isCoded ? 'coded' : 'uncoded',
        spec.reasonId ?? (isCoded ? coded : null),
        spec.failureMode ?? null,
        spec.failureSeverity ?? null,
        spec.assetId ?? null,
      ],
    );
    return id;
  };

  const reasonCode = async (code: string) => {
    const id = randomUUID();
    await sql(
      `INSERT INTO reason_codes (id, code, name, is_active, tenant_id) VALUES ($1, $2, $2, true, $3)`,
      [id, code, plant.tenantId],
    );
    return id;
  };

  const backlogStops = async (target: HdpePlant = plant): Promise<number> => {
    const [row] = await sql<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM production_events e
        WHERE e."tenant_id" = $1 AND e."unit_id" = $2 AND e."coding_state" = 'uncoded'
          AND e."physical_state" = 'closed' AND ${BACKLOG_STOP}`,
      [target.tenantId, target.extruder1Id],
    );
    return row.n;
  };

  /** The plant's approved `oee_policy`: the shipped template with the micro-stop fields of this spec. */
  const approveOeePolicy = async () => {
    const template = plantPolicyTemplates().find(
      (t) => t.kind === 'oee_policy',
    );
    await sql(
      `INSERT INTO "accounting_policies" ("tenant_id", "row_version", "policy_kind", "unit_id", "scope_key", "version",
              "body", "effective_from", "approved_at")
       VALUES ($1, 1, 'oee_policy', NULL, 'tenant', 1, $2::jsonb, '2000-01-01T00:00:00Z', now())`,
      [
        plant.tenantId,
        JSON.stringify({ ...(template?.body as object), ...MICRO_POLICY }),
      ],
    );
  };

  const loadEvents = () =>
    sql<EventRow[]>(
      `SELECT e."id", e."occurrence_id", e."start_time", e."end_time", e."impact_mode", e."schedule_class",
              e."failure_mode", e."failure_severity", rc."code" AS "reason_code", a."asset_type"
         FROM production_events e
         LEFT JOIN reason_codes rc ON rc."id" = e."reason_code_id"
         LEFT JOIN assets a ON a."id" = e."asset_id"
        WHERE e."tenant_id" = $1 AND e."unit_id" = $2`,
      [plant.tenantId, plant.extruder1Id],
    );

  const lossEventOf = (row: EventRow): LossEvent => ({
    eventId: row.id,
    revisionId: null,
    revision: null,
    occurrenceId: row.occurrence_id,
    physicalType: 'downtime',
    start: new Date(row.start_time),
    end: row.end_time ? new Date(row.end_time) : null,
    scheduleClass: row.schedule_class,
    oeeComponent: 'availability',
    impactMode: row.impact_mode,
    impactFraction: null,
    quantity: null,
    reasonCodeId: null,
    impactCodeId: null,
    failureMode: row.failure_mode,
    failureSeverity: row.failure_severity,
    reasonCode: row.reason_code,
    assetClass: row.asset_type,
  });

  const backlogNotification = async (userId: string) => {
    await sql(
      `INSERT INTO user_notifications (tenant_id, row_version, user_id, kind, dedupe_key, entity_type, entity_id, detail, work_item_key)
       VALUES ($1, 1, $2, 'uncoded_backlog', $3, 'unit', $4, $5::jsonb, $3)`,
      [
        plant.tenantId,
        userId,
        `uncoded:${plant.extruder1Id}:2026-11-03`,
        plant.extruder1Id,
        JSON.stringify({ localDate: '2026-11-03', stops: 2 }),
      ],
    );
  };

  beforeAll(async () => {
    await harness.start();
    manager = harness.dataSource.manager;
    const world = await seedEventWorld(harness.dataSource);
    plant = await seedHdpePlant(manager, world.organizationId);
    await approvedPlantRules(manager, {
      tenantId: plant.tenantId,
      approvedBy: null,
      except: ['oee_policy'],
    });
    await approveOeePolicy();
    coded = await reasonCode('MECH');
    trip = await reasonCode('TRIP');
    pump = randomUUID();
    await sql(
      `INSERT INTO assets (id, code, name, unit_id, tenant_id, asset_type) VALUES ($1, 'P-1', 'Feed pump', $2, $3, 'Pump')`,
      [pump, plant.extruder1Id, plant.tenantId],
    );
    await insertStop('S1', {
      start: '08:00:00',
      end: '10:00:00',
      reasonId: coded,
      failureMode: 'overheating',
      failureSeverity: 'critical',
    });
    await insertStop('S2', {
      start: '11:00:00',
      end: '11:30:00',
      scheduleClass: 'unknown',
    });
    await insertStop('S3', {
      start: '12:00:00',
      end: '13:00:00',
      scheduleClass: 'planned',
      reasonId: coded,
    });
    await insertStop('S4', { start: '14:00:00', end: '14:00:40' });
    await insertStop('S5', {
      start: '15:00:00',
      end: '16:00:00',
      impactMode: 'fractional',
    });
    await insertStop('S6', {
      start: '16:00:00',
      end: '16:10:00',
      scheduleClass: 'unknown',
      failureMode: 'electrical',
      failureSeverity: 'degraded',
    });
  });

  afterAll(async () => {
    await harness.stop();
  });

  it('same counts: coding gate 4 stops / 2 coded, reminder backlog 2 uncoded stops, failures 2', async () => {
    expect(
      await stopCodingCounts(manager, {
        tenantId: plant.tenantId,
        unitId: plant.extruder1Id,
        ...DAY_3NOV,
      }),
    ).toMatchObject({ stops: 4, coded: 2 });
    expect(await backlogStops()).toBe(2);
    const failures = await sql<Array<{ occurrence_id: string }>>(
      `SELECT occurrence_id FROM failure_events_v WHERE tenant_id = $1 AND unit_id = $2 ORDER BY start_time`,
      [plant.tenantId, plant.extruder1Id],
    );
    expect(failures.map((f) => f.occurrence_id)).toEqual([ids.S1, ids.S6]);
  });

  it('one failure rule in SQL and TS: failure_events_v rows equal the events isFunctionalFailure accepts, standby and derated failures included (ISO 14224)', async () => {
    await insertStop('STANDBY', {
      start: '18:30:00',
      end: '19:00:00',
      impactMode: 'none',
      failureSeverity: 'critical',
    });
    await insertStop('DERATE', {
      start: '19:30:00',
      end: '20:00:00',
      impactMode: 'fractional',
      failureSeverity: 'degraded',
    });
    const accepted = (await loadEvents())
      .filter((row) =>
        isFunctionalFailure({
          eventType: 'ProductionLoss',
          physicalType: 'downtime',
          scheduleClass: row.schedule_class,
          failureMode: row.failure_mode,
          failureSeverity: row.failure_severity,
          impactMode: row.impact_mode,
        }),
      )
      .map((row) => row.occurrence_id)
      .sort();
    const view = await sql<Array<{ occurrence_id: string }>>(
      `SELECT occurrence_id FROM failure_events_v WHERE tenant_id = $1 AND unit_id = $2`,
      [plant.tenantId, plant.extruder1Id],
    );
    expect(view.map((f) => f.occurrence_id).sort()).toEqual(accepted);
    expect(accepted).toEqual(expect.arrayContaining([ids.STANDBY, ids.DERATE]));
    await sql(`DELETE FROM production_events WHERE id = ANY($1::uuid[])`, [
      [ids.STANDBY, ids.DERATE],
    ]);
  });

  it('one micro rule in SQL and TS: STOP_OCCURRENCE_SQL keeps exactly the occurrences isStopOccurrence keeps', async () => {
    await insertStop('TRIP40', {
      start: '17:00:00',
      end: '17:00:40',
      reasonId: trip,
    });
    await insertStop('PUMP90', {
      start: '17:10:00',
      end: '17:11:30',
      assetId: pump,
    });
    const kept = (await loadEvents())
      .map(lossEventOf)
      .filter((e) => isStopOccurrence([e], MICRO_POLICY, RESOLVE_AT))
      .map((e) => e.occurrenceId)
      .sort();
    const sqlKept = await sql<Array<{ occurrence_id: string }>>(
      `SELECT e."occurrence_id" FROM production_events e
        WHERE e."tenant_id" = $1 AND e."unit_id" = $2 AND ${STOP_CANDIDATE_SQL('e')} AND ${STOP_OCCURRENCE_SQL('e')}`,
      [plant.tenantId, plant.extruder1Id],
    );
    expect(sqlKept.map((r) => r.occurrence_id).sort()).toEqual(kept);
    expect(kept).toContain(ids.TRIP40);
    expect(kept).not.toContain(ids.PUMP90);
    await sql(`DELETE FROM production_events WHERE id = ANY($1::uuid[])`, [
      [ids.TRIP40, ids.PUMP90],
    ]);
  });

  it('the refresh counts what the producer counts, and a day whose last uncoded stops are micro-stops resolves (T5.1)', async () => {
    const user = randomUUID();
    await sql(
      `INSERT INTO users (id, name, email, password_hash, role, tenant_id) VALUES ($1, 'Operator', $2, 'x', 'Operator', $3)`,
      [user, `${user}@test.local`, plant.tenantId],
    );
    await backlogNotification(user);
    await sql(
      `UPDATE production_events SET coding_state = 'coded', reason_code_id = $2 WHERE id = $1`,
      [ids.S2, coded],
    );
    for (const statement of REFRESH_STATEMENTS)
      await sql(statement, [plant.tenantId, RESOLVE_AT]);
    const [refreshed] = await sql<Array<{ stops: string }>>(
      `SELECT detail->>'stops' AS stops FROM user_notifications WHERE user_id = $1`,
      [user],
    );
    expect(refreshed.stops).toBe('1');
    await sql(
      `UPDATE production_events SET coding_state = 'coded', reason_code_id = $2 WHERE id = $1`,
      [ids.S6, coded],
    );
    for (const statement of RESOLUTION_STATEMENTS)
      await sql(statement, [plant.tenantId, RESOLVE_AT]);
    const [resolved] = await sql<
      Array<{ resolved_at: Date | null; resolution: string | null }>
    >(
      `SELECT resolved_at, resolution FROM user_notifications WHERE user_id = $1`,
      [user],
    );
    expect(resolved.resolved_at).not.toBeNull();
    expect(resolved.resolution).toBe('completed');
  });

  it('the long-stop filter takes an open unknown stop, not an open planned stop', async () => {
    const unknown = await insertStop('OPEN_UNKNOWN', {
      start: '17:30:00',
      end: null,
      scheduleClass: 'unknown',
    });
    const planned = await insertStop('OPEN_PLANNED', {
      start: '17:30:00',
      end: null,
      scheduleClass: 'planned',
    });
    const open = await sql<Array<{ id: string }>>(
      `SELECT e."id" FROM production_events e
        WHERE e."tenant_id" = $1 AND e."end_time" IS NULL AND e."physical_state" = 'open' AND ${UNPLANNED_STOP_SQL('e')}`,
      [plant.tenantId],
    );
    expect(open.map((r) => r.id)).toEqual([unknown]);
    await sql(`DELETE FROM production_events WHERE id = ANY($1::uuid[])`, [
      [unknown, planned],
    ]);
  });

  it('no approved oee_policy: the sweeps apply no micro filter (a 40 s stop is a backlog candidate) and the coding gate answers 422 (OD7, N4)', async () => {
    const world = await seedEventWorld(harness.dataSource);
    const bare = await seedHdpePlant(manager, world.organizationId);
    await approvedPlantRules(manager, {
      tenantId: bare.tenantId,
      approvedBy: null,
      except: ['oee_policy'],
    });
    await insertStop('BARE40', { start: '14:00:00', end: '14:00:40' }, bare);
    expect(await backlogStops(bare)).toBe(1);
    await expect(
      stopCodingCounts(manager, {
        tenantId: bare.tenantId,
        unitId: bare.extruder1Id,
        ...DAY_3NOV,
      }),
    ).rejects.toMatchObject({ response: { code: 'POLICY_NOT_APPROVED' } });
  });
});
