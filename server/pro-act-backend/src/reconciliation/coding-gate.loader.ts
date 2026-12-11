import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { toDec } from '../domain/actuals/decimal';
import {
  CodedRatio,
  codingGate,
  CodingGateResult,
  StopCodingCounts,
} from '../domain/reconciliation/coding-gate';
import { declaredCodingGate } from '../domain/reconciliation/declared-coding-gate';
import { lossEventCodingCounts } from './declared-events';
import { submitGateOf } from '../periods/reconciliation-options';
import { policyBodiesInForce } from '../periods/policy-bodies-in-force';
import { policyNotInForce } from '../policies/policy-not-in-force';
import {
  STOP_CANDIDATE_SQL,
  STOP_OCCURRENCE_SQL,
} from '../domain/reliability/stop-definition';
import { RevisionState } from './revision-state';

const FAILURE_DETAIL = `(e."failure_mode" IS NOT NULL OR e."failure_severity" IS NOT NULL OR e."maintainable_item" IS NOT NULL
        OR e."failure_mechanism" IS NOT NULL OR e."failure_cause" IS NOT NULL)`;

/**
 * D-P7-4 (D14): stop occurrences overlapping the period (the stops `coded_downtime_ratio` measures: stopping impact,
 * any class, micro-stops left out by `STOP_OCCURRENCE_SQL`), by coding. An occurrence is coded when every stop event
 * of it in the window has a reason code; pending when each uncoded one is marked for investigation; verified when
 * every event is; failure-detailed / validated when one event is. Uses IDX_production_events_unit_span.
 */
const COUNTS_SQL = `SELECT count(*)::int AS "stops",
       count(*) FILTER (WHERE g."coded")::int AS "coded",
       count(*) FILTER (WHERE NOT g."coded" AND g."pending")::int AS "pending",
       count(*) FILTER (WHERE g."verified")::int AS "verified",
       count(*) FILTER (WHERE g."failure_detailed")::int AS "failure_detailed",
       count(*) FILTER (WHERE g."validated")::int AS "validated"
  FROM (SELECT bool_and(e."reason_code_id" IS NOT NULL) AS "coded",
               bool_and(e."reason_code_id" IS NOT NULL OR e."investigation_pending") AS "pending",
               bool_and(e."verified_at" IS NOT NULL) AS "verified",
               bool_or(${FAILURE_DETAIL}) AS "failure_detailed",
               bool_or(${FAILURE_DETAIL} AND e."validated_at" IS NOT NULL) AS "validated"
          FROM "production_events" e
         WHERE e."tenant_id" = $1 AND e."unit_id" = $2 AND ${STOP_CANDIDATE_SQL('e')}
           AND tstzrange(e."start_time", e."end_time", '[)') && tstzrange($3, $4, '[)')
           AND ${STOP_OCCURRENCE_SQL('e')}
         GROUP BY e."occurrence_id") g`;

/** The period-level `coded_downtime_ratio` of the run (the KPI shown on the downtime screens). */
const RATIO_SQL = `SELECT k."value", k."numerator", k."denominator" FROM "kpi_results" k
 WHERE k."tenant_id" = $1 AND k."run_id" = $2 AND k."metric" = 'coded_downtime_ratio'
   AND k."scope"->>'level' = 'period'
 LIMIT 1`;

/**
 * Stop occurrences of a unit overlapping `[from, to)` by coding (a shift period or a production day). The micro-stop
 * rule needs the unit's approved `oee_policy` in force at `from`: none → 422 POLICY_NOT_APPROVED (N4).
 */
export async function stopCodingCounts(
  manager: EntityManager,
  window: { tenantId: string; unitId: string; from: Date; to: Date },
): Promise<StopCodingCounts> {
  const [oee] = await policyBodiesInForce(manager, 'oee_policy', [
    { tenantId: window.tenantId, unitId: window.unitId, at: window.from },
  ]);
  if (oee === undefined) {
    const { tenantId, unitId, from } = window;
    throw await policyNotInForce(manager, {
      tenantId,
      unitId,
      kind: 'oee_policy',
      at: from,
    });
  }
  const [row]: Array<{
    stops: number;
    coded: number;
    pending: number;
    verified: number;
    failure_detailed: number;
    validated: number;
  }> = await manager.query(COUNTS_SQL, [
    window.tenantId,
    window.unitId,
    window.from,
    window.to,
  ]);
  return {
    stops: row?.stops ?? 0,
    coded: row?.coded ?? 0,
    investigationPending: row?.pending ?? 0,
    verified: row?.verified ?? 0,
    failureDetailed: row?.failure_detailed ?? 0,
    validated: row?.validated ?? 0,
  };
}

async function ratioOf(
  manager: EntityManager,
  state: RevisionState,
): Promise<CodedRatio> {
  if (!state.run) {
    return { value: null, codedSeconds: null, stoppedSeconds: null };
  }
  const [row]: Array<{
    value: string | null;
    numerator: string | null;
    denominator: string | null;
  }> = await manager.query(RATIO_SQL, [state.period.tenantId, state.run.id]);
  return {
    value: toDec(row?.value ?? null),
    codedSeconds: toDec(row?.numerator ?? null),
    stoppedSeconds: toDec(row?.denominator ?? null),
  };
}

/**
 * SME D12 gate of a revision's period with the `submitGate` of the tolerance policy the run used (a version
 * without the option: `warn` at 95 %). Shown on the period page; refuses a submission only in `block` mode.
 */
export async function loadCodingGate(
  manager: EntityManager,
  state: RevisionState,
): Promise<CodingGateResult> {
  const { period } = state;
  if (state.lossBasis === 'declared') {
    const losses = await lossEventCodingCounts(manager, {
      tenantId: period.tenantId,
      unitId: period.unitId,
      localDate: period.localDate,
      period,
    });
    return declaredCodingGate(losses, submitGateOf(state.tolerance.body));
  }
  const counts = await stopCodingCounts(manager, {
    tenantId: period.tenantId,
    unitId: period.unitId,
    from: period.utcStart,
    to: period.utcEnd,
  });
  const ratio = await ratioOf(manager, state);
  return codingGate(counts, ratio, submitGateOf(state.tolerance.body));
}

/** Declared gates have a ratio but no stop seconds (they count production loss events, not stops). */
function gateSubject(gate: CodingGateResult): string {
  return gate.codedRatio !== null && gate.codedSeconds === null
    ? 'production loss coding'
    : 'stop coding';
}

/** 422 CODING_INCOMPLETE (`details.issues`) when a `block` gate fails; a `warn` gate never refuses. */
export function assertCodingGate(gate: CodingGateResult): void {
  if (gate.mode !== 'block' || gate.passes) return;
  throw new UnprocessableEntityException({
    code: 'CODING_INCOMPLETE',
    message: `${gateSubject(gate)} is incomplete: ${gate.issues.map((i) => i.message).join('; ')}`,
    details: { issues: gate.issues, codingGate: gate },
  });
}
