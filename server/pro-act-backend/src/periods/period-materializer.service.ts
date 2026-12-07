import { Injectable } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { buildPeriods, DesiredPeriod } from '../domain/periods/period-builder';
import { ActualsJobsService } from './actuals-jobs.service';
import { ProductionPeriod } from './entities/production-period.entity';
import { grainLookup } from './period-grain-lookup';
import { loadPieces } from './period-pieces.loader';
import { SliceResolverService } from './slice-resolver.service';

export interface MaterializeRequest {
  tenantId: string;
  /** null = every unit of the tenant with an approved profile */
  unitIds: string[] | null;
  from: Date;
  to: Date;
}

export interface MaterializeResult {
  created: number;
  /** desired periods that overlap a current period with other bounds (calendar or cadence changed after the fact) */
  skipped: number;
  periodIds: string[];
}

/**
 * `PeriodMaterializer` of plan 2.4 step 1 under the PLA cadence (P4 4.4, D-P4-4): from the unchanged calendar's shift
 * instances, one production period per shift (its pieces merged) or per operational day (`buildPeriods`, the grain from
 * `grainLookup`), each created once its first piece has started in `[from, to)`, for units with an approved profile in
 * that range — idempotent (a current period of the same bounds is kept) and serialized per tenant (advisory lock).
 * Desired periods overlapping a current period with other bounds are not forced in (the exclusion constraint keeps
 * periods disjoint); they are counted as skipped. New periods get their product slices at once. Existing periods of
 * the range without a slice are re-resolved when their unit is in declared mode (the policy may now name the
 * accounting product); those that gain a slice are queued for a recompute.
 */
@Injectable()
export class PeriodMaterializerService {
  constructor(
    private readonly slices: SliceResolverService,
    private readonly jobs: ActualsJobsService,
  ) {}

  async materialize(
    manager: EntityManager,
    request: MaterializeRequest,
  ): Promise<MaterializeResult> {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      `production_periods:${request.tenantId}`,
    ]);
    const unitIds = await this.unitsWithProfile(manager, request);
    if (unitIds.length === 0) return { created: 0, skipped: 0, periodIds: [] };
    const pieces = await loadPieces(manager, { ...request, unitIds });
    const grainOf = await grainLookup(manager, request.tenantId, pieces);
    const desired = buildPeriods(pieces, grainOf).filter(
      (period) =>
        period.utcStart >= request.from && period.utcStart < request.to,
    );
    const inserted = await insertPeriods(manager, request.tenantId, desired);
    const skipped = await countSkipped(manager, request.tenantId, desired);
    const created = inserted.length
      ? await manager.find(ProductionPeriod, {
          where: { id: In(inserted.map((row) => row.id)) },
        })
      : [];
    await this.slices.resolve(manager, created);
    await this.reresolveSliceless(manager, request, unitIds);
    return {
      created: created.length,
      skipped,
      periodIds: created.map((period) => period.id),
    };
  }

  /** Open periods of the range without an active slice, re-resolved under the declared rule only. */
  private async reresolveSliceless(
    manager: EntityManager,
    request: MaterializeRequest,
    unitIds: string[],
  ): Promise<void> {
    const rows: Array<{ id: string }> = await manager.query(
      `SELECT p."id" FROM "production_periods" p
        WHERE p."tenant_id" = $1 AND p."unit_id" = ANY($2::uuid[]) AND p."utc_start" >= $3 AND p."utc_start" < $4
          AND p."state_readiness" <> 'reconciled' AND p."retired_at" IS NULL
          AND NOT EXISTS (SELECT 1 FROM "period_product_slices" s
                           WHERE s."period_id" = p."id" AND s."superseded_at" IS NULL)`,
      [request.tenantId, unitIds, request.from, request.to],
    );
    if (rows.length === 0) return;
    const periods = await manager.find(ProductionPeriod, {
      where: { id: In(rows.map((row) => row.id)) },
    });
    const changed = await this.slices.resolve(manager, periods, {
      declaredOnly: true,
    });
    if (changed.length === 0) return;
    await this.jobs.enqueueIds(
      manager,
      request.tenantId,
      changed,
      'declared_slice_resolved',
    );
  }

  private async unitsWithProfile(
    manager: EntityManager,
    request: MaterializeRequest,
  ): Promise<string[]> {
    const rows: Array<{ unit_id: string }> = await manager.query(
      `SELECT DISTINCT "unit_id" FROM "production_profiles"
        WHERE "tenant_id" = $1 AND "state" = 'approved' AND "effective_from" < $3
          AND ("effective_to" IS NULL OR "effective_to" > $2)
          AND ($4::uuid[] IS NULL OR "unit_id" = ANY($4::uuid[]))`,
      [request.tenantId, request.from, request.to, request.unitIds],
    );
    return rows.map((row) => row.unit_id);
  }
}

/** The desired periods as parallel arrays for `unnest` (position = order). */
function columnsOf(desired: readonly DesiredPeriod[]): unknown[] {
  return [
    desired.map((p) => p.unitId),
    desired.map((p) => p.shiftInstanceId),
    desired.map((p) => p.calendarVersionId),
    desired.map((p) => p.utcStart),
    desired.map((p) => p.utcEnd),
    desired.map((p) => p.localDate),
    desired.map((p) => p.shiftName),
    desired.map((p) => p.isExcluded),
    desired.map((p) => p.exclusionKind),
    desired.map((p) => p.grain),
  ];
}

const DESIRED = `unnest($2::uuid[], $3::uuid[], $4::uuid[], $5::timestamptz[], $6::timestamptz[], $7::date[],
                $8::varchar[], $9::boolean[], $10::varchar[], $11::varchar[]) WITH ORDINALITY
         AS d("unit_id", "shift_instance_id", "calendar_version_id", "utc_start", "utc_end", "local_date",
              "shift_name", "is_excluded", "exclusion_kind", "grain", "ord")`;

/** Inserts the desired periods no current period overlaps; returns the new ids. Uses EX_production_periods_unit_no_overlap. */
async function insertPeriods(
  manager: EntityManager,
  tenantId: string,
  desired: readonly DesiredPeriod[],
): Promise<Array<{ id: string }>> {
  if (desired.length === 0) return [];
  return manager.query(
    `INSERT INTO "production_periods" ("tenant_id", "row_version", "unit_id", "shift_instance_id",
            "calendar_version_id", "utc_start", "utc_end", "local_date", "shift_name", "is_excluded", "exclusion_kind", "grain")
     SELECT $1, 1, d."unit_id", d."shift_instance_id", d."calendar_version_id", d."utc_start", d."utc_end",
            d."local_date", d."shift_name", d."is_excluded", d."exclusion_kind", d."grain"
       FROM ${DESIRED}
      WHERE NOT EXISTS (SELECT 1 FROM "production_periods" p WHERE p."unit_id" = d."unit_id" AND p."retired_at" IS NULL
              AND tstzrange(p."utc_start", p."utc_end", '[)') && tstzrange(d."utc_start", d."utc_end", '[)'))
      ORDER BY d."ord"
     RETURNING "id"`,
    [tenantId, ...columnsOf(desired)],
  );
}

/** Desired periods without a current period of the same bounds: they overlap one with other bounds. */
async function countSkipped(
  manager: EntityManager,
  tenantId: string,
  desired: readonly DesiredPeriod[],
): Promise<number> {
  if (desired.length === 0) return 0;
  const rows: Array<{ count: number }> = await manager.query(
    `SELECT count(*)::int AS "count" FROM ${DESIRED}
      WHERE NOT EXISTS (SELECT 1 FROM "production_periods" p
              WHERE p."tenant_id" = $1 AND p."unit_id" = d."unit_id" AND p."retired_at" IS NULL
                AND p."utc_start" = d."utc_start" AND p."utc_end" = d."utc_end")`,
    [tenantId, ...columnsOf(desired)],
  );
  return rows[0]?.count ?? 0;
}
