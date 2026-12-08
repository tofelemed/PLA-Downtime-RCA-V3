import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Dec, toDec, ZERO } from '../domain/actuals/decimal';
import type { PeriodGrain } from '../domain/cadence/period-grain';
import {
  declaredMatch,
  DeclaredPeriodKey,
} from '../domain/accounting/declared-match';
import { parseDeclaredFigures } from '../domain/events/declared-figures';
import { LossEventCodingCounts } from '../domain/reconciliation/declared-coding-gate';
import { isDeclaredConfirmed } from '../domain/reconciliation/declared-confirmation';
import { periodsOfDate } from '../periods/date-periods';

/** A period a declared production loss is matched to (I10). */
export interface DeclaredPeriodRef {
  tenantId: string;
  unitId: string;
  localDate: string;
  shiftName: string | null;
  grain: PeriodGrain;
  utcStart: Date;
  utcEnd: Date;
}

interface CandidateRow {
  id: string;
  source_kind: string;
  declared_figures: unknown;
  production_date: string | null;
  shift_name: string | null;
  start_time: Date;
  end_time: Date | null;
  coded: boolean;
  investigation_pending: boolean;
  verified: boolean;
  quantity: string | null;
}

/**
 * The unit's live production loss events of an operational date, in the engine's order (earliest start, then
 * earliest recorded, then lowest id). Uses IDX_production_events_declared_day (tenant, unit, production_date).
 */
const CANDIDATES_SQL = `SELECT e."id", e."source_kind"::text AS "source_kind", e."declared_figures",
       to_char(e."production_date", 'YYYY-MM-DD') AS "production_date", e."shift_name", e."start_time", e."end_time",
       e."reason_code_id" IS NOT NULL AS "coded", e."investigation_pending", e."verified_at" IS NOT NULL AS "verified",
       e."quantity"::text AS "quantity"
  FROM "production_events" e
 WHERE e."tenant_id" = $1 AND e."unit_id" = $2 AND e."production_date" = $3::date
   AND e."declared_figures" IS NOT NULL AND e."retracted_at" IS NULL
   AND e."physical_type" = 'production_loss' AND e."physical_state" IN ('open', 'closed')
 ORDER BY e."start_time", e."created_at", e."id"`;

type DayKey = Pick<DeclaredPeriodRef, 'tenantId' | 'unitId' | 'localDate'>;

const candidatesOf = (manager: EntityManager, key: DayKey) =>
  manager.query<CandidateRow[]>(CANDIDATES_SQL, [
    key.tenantId,
    key.unitId,
    key.localDate,
  ]);

/** The candidates matched to the period (`declaredMatch`), in order. */
async function matchedTo(
  manager: EntityManager,
  period: DeclaredPeriodRef,
  rows: readonly CandidateRow[],
): Promise<CandidateRow[]> {
  if (rows.length === 0) return [];
  const windows = (await periodsOfDate(manager, period)).map((p) => p.window);
  const key: DeclaredPeriodKey = {
    localDate: period.localDate,
    shiftName: period.shiftName,
    grain: period.grain,
    window: { start: period.utcStart, end: period.utcEnd },
  };
  return rows.filter(
    (row) =>
      declaredMatch(
        {
          productionDate: row.production_date,
          shiftName: row.shift_name,
          start: new Date(row.start_time),
          end: row.end_time ? new Date(row.end_time) : null,
        },
        key,
        windows,
      ) === 'match',
  );
}

const positive = (value: string | null): Dec => {
  const dec = toDec(value);
  return dec && dec.gt(ZERO) ? dec : ZERO;
};

function countsOf(rows: readonly CandidateRow[]): LossEventCodingCounts {
  const coded = rows.filter((row) => row.coded);
  return {
    events: rows.length,
    coded: coded.length,
    investigationPending: rows.filter(
      (row) => !row.coded && row.investigation_pending,
    ).length,
    verified: rows.filter((row) => row.verified).length,
    shortfall: rows.reduce(
      (sum, row) => sum.plus(positive(row.quantity)),
      ZERO,
    ),
    codedShortfall: coded.reduce(
      (sum, row) => sum.plus(positive(row.quantity)),
      ZERO,
    ),
  };
}

/**
 * Production loss events of a unit's operational date by coding (I10): with `period`, the events matched to that
 * period; with null, every declared event of the production day.
 */
export async function lossEventCodingCounts(
  manager: EntityManager,
  scope: DayKey & {
    period: Omit<DeclaredPeriodRef, 'tenantId' | 'unitId' | 'localDate'> | null;
  },
): Promise<LossEventCodingCounts> {
  const rows = await candidatesOf(manager, scope);
  if (!scope.period) return countsOf(rows);
  return countsOf(
    await matchedTo(manager, { ...scope, ...scope.period }, rows),
  );
}

/**
 * SME D13 bulk verification of a period on the declared basis: the production loss events matched to it (the events
 * its declared coding gate counts) whose coding is not verified yet, in the engine's order.
 */
export async function unverifiedLossEventIds(
  manager: EntityManager,
  period: DeclaredPeriodRef,
): Promise<string[]> {
  const matched = await matchedTo(
    manager,
    period,
    await candidatesOf(manager, period),
  );
  return matched.filter((row) => !row.verified).map((row) => row.id);
}

/** 409 DECLARED_NOT_CONFIRMED (D8): OT has not confirmed the production loss the period is booked on. */
export function declaredNotConfirmed(status: string | null): ConflictException {
  return new ConflictException({
    code: 'DECLARED_NOT_CONFIRMED',
    message: "OT has not confirmed this day's production loss yet",
    details: { sourceStatus: status },
  });
}

/** D8: in declared mode the production loss event matched to the period (as the engine picks it) must be confirmed. */
export async function assertDeclaredConfirmed(
  manager: EntityManager,
  period: DeclaredPeriodRef,
): Promise<void> {
  const [row] = await matchedTo(
    manager,
    period,
    await candidatesOf(manager, period),
  );
  const status = row
    ? (parseDeclaredFigures(row.declared_figures)?.sourceStatus ?? null)
    : null;
  if (!row || !isDeclaredConfirmed(row.source_kind, status)) {
    throw declaredNotConfirmed(status);
  }
}
