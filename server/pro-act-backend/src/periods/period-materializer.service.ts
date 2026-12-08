import { Injectable } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { buildPeriods } from '../domain/periods/period-builder';
import { reviewDaysOf } from '../production-event/revisions/declared-day-items';
import { ActualsJobsService } from './actuals-jobs.service';
import { rederiveForSpans } from './event-day-rederive';
import { ProductionPeriod } from './entities/production-period.entity';
import { grainLookup } from './period-grain-lookup';
import { countSkipped, insertPeriods } from './period-insert';
import { loadPieces } from './period-pieces.loader';
import { beforeRetirement, retiredAtOf } from './retired-units';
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
 * accounting product); those that gain a slice are queued for a recompute. A unit retired at or before `from` gets
 * nothing, and a unit retired inside the range only periods whose pieces start before its retirement (P7 7.1, F08). Events of the unit dates it creates are
 * dated again (B01: stored before their instances existed), and their declared losses reviewed against the new
 * periods (P4 4.7, A25: a PLA stored before its periods existed gets its grain item now).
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
    const pieces = beforeRetirement(
      await loadPieces(manager, { ...request, unitIds }),
      await retiredAtOf(manager, request.tenantId, unitIds),
    );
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
    await rederiveForSpans(manager, request.tenantId, created);
    await reviewDaysOf(manager, request.tenantId, created);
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
      `SELECT DISTINCT pr."unit_id" FROM "production_profiles" pr
         JOIN "units" u ON u."id" = pr."unit_id"
        WHERE pr."tenant_id" = $1 AND pr."state" = 'approved' AND pr."effective_from" < $3
          AND (pr."effective_to" IS NULL OR pr."effective_to" > $2)
          AND (u."retired_at" IS NULL OR u."retired_at" > $2)
          AND ($4::uuid[] IS NULL OR pr."unit_id" = ANY($4::uuid[]))`,
      [request.tenantId, request.from, request.to, request.unitIds],
    );
    return rows.map((row) => row.unit_id);
  }
}
