import { Injectable } from '@nestjs/common';
import { EntityManager, In, IsNull } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { AccountingPoliciesService } from './accounting-policies.service';
import { ActualsAdjustment } from './entities/actuals-adjustment.entity';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import {
  PeriodWarning,
  ProductionPeriod,
} from './entities/production-period.entity';
import { loadCadenceRows } from '../cadence/unit-cadence.loader';
import { cadenceOn } from '../domain/cadence/unit-cadence';
import { CoveredPeriod, coveredPeriods } from './loss-accounting-cover';
import { unitLossBasis } from './loss-accounting-policy';
import { carrySignalSummaries } from './slice-summary-carry';
import {
  BaselinePlanRow,
  DesiredSlice,
  planSlices,
  ProfileRow,
  sameSlice,
  SlicePlan,
} from './slice-plan';
import { planDeclaredSlice } from './slice-plan-declared';
import { ProductEvidence } from './product-evidence';
import {
  loadDeclaredEvidence,
  loadTransitionEvidence,
} from './product-evidence.loader';

/** A slice the resolver just inserted, with its id. */
type InsertedSlice = DesiredSlice & { id: string };

/** Evidence of the running product (5.3b): grade transitions per unit, the PLA product per declared period. */
interface PeriodEvidence {
  transitions: Map<string, ProductEvidence[]>;
  declared: Map<string, ProductEvidence[]>;
}

/** Bounds of a group of periods (one load of plan rows and profiles for all of them). */
interface Span {
  tenantId: string;
  unitIds: string[];
  from: Date;
  to: Date;
}

/**
 * Writes the product slices of periods (plan 2.4 step 1): loads the accounting-baseline plan periods and
 * approved profiles of the periods' units once, plans each period's slices (`planSlices`), keeps unchanged
 * slices, retires changed ones (`superseded_at`, results keep pointing at them) and inserts the new ones
 * with the actuals policy in force (profile pin, else unit, else tenant).
 */
@Injectable()
export class SliceResolverService {
  constructor(private readonly policies: AccountingPoliciesService) {}

  /**
   * Returns the ids of periods whose slice set changed. `declaredOnly` leaves every period whose unit is in
   * computed mode at its start untouched (the re-resolution of slice-less declared periods). A period no approved
   * `loss_accounting` version covers is refused (422 POLICY_NOT_APPROVED); `skipUncovered` (the message consumers)
   * leaves it as it is instead, so it cannot hold back the covered periods of the same change.
   */
  async resolve(
    manager: EntityManager,
    requested: readonly ProductionPeriod[],
    options: { declaredOnly?: boolean; skipUncovered?: boolean } = {},
  ): Promise<string[]> {
    const covered = await coveredPeriods(
      manager,
      requested,
      Boolean(options.declaredOnly || options.skipUncovered),
    );
    if (covered.length === 0) return [];
    const periods = covered.map((entry) => entry.period);
    const span = spanOf(periods);
    const [planRows, profiles] = await Promise.all([
      this.baselineRows(manager, span),
      this.profiles(manager, span),
    ]);
    const active = await manager.find(PeriodProductSlice, {
      where: { periodId: In(periods.map((p) => p.id)), supersededAt: IsNull() },
    });
    const declared = await declaredProducts(manager, covered);
    const evidence = await evidenceOf(manager, span, periods, declared);
    const changed: string[] = [];
    for (const [index, period] of periods.entries()) {
      const product = declared[index];
      if (options.declaredOnly && product === undefined) continue;
      const plan: SlicePlan =
        product === undefined
          ? planSlices(
              period,
              planRows,
              profiles,
              evidence.transitions.get(period.unitId),
            )
          : planDeclaredSlice(
              period,
              planRows,
              profiles,
              product,
              evidence.declared.get(period.id),
            );
      const current = active.filter((slice) => slice.periodId === period.id);
      const applied = await this.apply(manager, period, plan.slices, current);
      if (applied.changed) changed.push(period.id);
      const warnings = [...plan.warnings, ...applied.warnings];
      await manager.update(ProductionPeriod, period.id, {
        selectedPlanVersionId: plan.planVersionId,
        // jsonb column: TypeORM's deep-partial type cannot express open records
        warnings: warnings as QueryDeepPartialEntity<PeriodWarning>[],
        slicesResolvedAt: new Date(),
      });
    }
    return changed;
  }

  /** Whether the slice set changed, and the warnings of summary rows that could not follow a new slice. */
  private async apply(
    manager: EntityManager,
    period: ProductionPeriod,
    desired: readonly DesiredSlice[],
    current: readonly PeriodProductSlice[],
  ): Promise<{ changed: boolean; warnings: PeriodWarning[] }> {
    const stale = current.filter(
      (slice) => !desired.some((d) => sameSlice(d, slice)),
    );
    const fresh = desired.filter(
      (d) => !current.some((slice) => sameSlice(d, slice)),
    );
    if (stale.length === 0 && fresh.length === 0) {
      return { changed: false, warnings: [] };
    }
    if (stale.length > 0) {
      await manager.update(
        PeriodProductSlice,
        { id: In(stale.map((slice) => slice.id)) },
        { supersededAt: new Date() },
      );
    }
    const inserted = new Map<string, InsertedSlice>();
    for (const slice of fresh) {
      const id = await this.insert(manager, period, slice);
      inserted.set(slice.productId, { ...slice, id });
    }
    await this.carryAdjustments(manager, stale, inserted);
    const warnings = await carrySignalSummaries(manager, stale, inserted);
    return { changed: true, warnings };
  }

  private async insert(
    manager: EntityManager,
    period: ProductionPeriod,
    slice: DesiredSlice,
  ): Promise<string> {
    const policyId =
      slice.pinnedPolicyId ??
      (await this.policies.sourceAuthorityId(
        manager,
        { tenantId: period.tenantId, unitId: period.unitId },
        slice.windowFrom,
      ));
    const result = await manager.insert(PeriodProductSlice, {
      tenantId: period.tenantId,
      periodId: period.id,
      productId: slice.productId,
      profileId: slice.profileId,
      planPeriodId: slice.planPeriodId,
      source: slice.source,
      windowFrom: slice.windowFrom,
      windowTo: slice.windowTo,
      campaignFrom: slice.campaignFrom,
      campaignTo: slice.campaignTo,
      quantityUom: slice.quantityUom,
      actualsPolicyId: policyId,
    });
    return String(result.identifiers[0].id);
  }

  /** Adjustments of a retired slice follow the new slice of the same product (they describe the product). */
  private async carryAdjustments(
    manager: EntityManager,
    stale: readonly PeriodProductSlice[],
    inserted: ReadonlyMap<string, InsertedSlice>,
  ): Promise<void> {
    for (const slice of stale) {
      const successor = inserted.get(slice.productId);
      if (!successor) continue;
      await manager.update(
        ActualsAdjustment,
        { sliceId: slice.id },
        { sliceId: successor.id },
      );
    }
  }

  private async baselineRows(
    manager: EntityManager,
    span: Span,
  ): Promise<BaselinePlanRow[]> {
    const rows: Array<Record<string, unknown>> = await manager.query(
      `SELECT pp."id", pp."plan_version_id", pp."unit_id", pp."profile_id", pp."quantity_uom", pp."utc_start",
              pp."utc_end", sl."product_id", sl."campaign_from", sl."campaign_to"
         FROM "plan_periods" pp
         JOIN "plan_versions" v ON v."id" = pp."plan_version_id" AND v."approval_state" = 'approved'
         JOIN "plan_scenarios" s ON s."id" = v."scenario_id" AND s."is_accounting_baseline"
         JOIN "plan_product_slices" sl ON sl."id" = pp."slice_id"
        WHERE pp."tenant_id" = $1 AND pp."unit_id" = ANY($2::uuid[]) AND pp."utc_start" < $4 AND pp."utc_end" > $3
        ORDER BY pp."utc_start", sl."position"`,
      [span.tenantId, span.unitIds, span.from, span.to],
    );
    return rows.map((row) => ({
      planPeriodId: row.id as string,
      planVersionId: row.plan_version_id as string,
      unitId: row.unit_id as string,
      productId: row.product_id as string,
      profileId: (row.profile_id as string | null) ?? null,
      quantityUom: (row.quantity_uom as string | null) ?? null,
      utcStart: new Date(row.utc_start as string),
      utcEnd: new Date(row.utc_end as string),
      campaignFrom: dateOrNull(row.campaign_from),
      campaignTo: dateOrNull(row.campaign_to),
    }));
  }

  private async profiles(
    manager: EntityManager,
    span: Span,
  ): Promise<ProfileRow[]> {
    const rows: Array<Record<string, unknown>> = await manager.query(
      `SELECT "id", "unit_id", "product_id", "quantity_uom", "effective_from", "effective_to", "actuals_policy_id",
              "operating_mode"
         FROM "production_profiles"
        WHERE "tenant_id" = $1 AND "unit_id" = ANY($2::uuid[]) AND "state" = 'approved'
          AND "effective_from" < $4
          AND ("effective_to" IS NULL OR "effective_to" > $3)`,
      [span.tenantId, span.unitIds, span.from, span.to],
    );
    return rows.map((row) => ({
      id: row.id as string,
      unitId: row.unit_id as string,
      productId: row.product_id as string,
      quantityUom: (row.quantity_uom as string | null) ?? null,
      effectiveFrom: new Date(row.effective_from as string),
      effectiveTo: dateOrNull(row.effective_to),
      actualsPolicyId: (row.actuals_policy_id as string | null) ?? null,
      operatingMode: row.operating_mode as string,
    }));
  }
}

/**
 * Per period: `undefined` when the unit's `loss_accounting` in force at the period start is computed, or the unit
 * has no PLA cadence row on the period's date (D-P4-2); else the policy's `accountingProductId`
 * (null = none) — the declared slice rule applies.
 */
async function declaredProducts(
  manager: EntityManager,
  covered: readonly CoveredPeriod[],
): Promise<Array<string | null | undefined>> {
  const cadence = await loadCadenceRows(
    manager,
    spanOf(covered.map((entry) => entry.period)),
  );
  return covered.map(({ period, policy }) => {
    const row = cadenceOn(cadence, period.unitId, period.localDate);
    return unitLossBasis(policy, row) === 'declared'
      ? policy.accountingProductId
      : undefined;
  });
}

/** The running-product evidence of the periods: one transitions query for the span, one payload query (5.3b). */
async function evidenceOf(
  manager: EntityManager,
  span: Span,
  periods: readonly ProductionPeriod[],
  declared: ReadonlyArray<string | null | undefined>,
): Promise<PeriodEvidence> {
  const declaredPeriods = periods.filter((_, i) => declared[i] !== undefined);
  const [transitions, payloads] = await Promise.all([
    loadTransitionEvidence(manager, span),
    loadDeclaredEvidence(manager, span.tenantId, declaredPeriods),
  ]);
  return { transitions, declared: payloads };
}

function spanOf(periods: readonly ProductionPeriod[]): Span {
  return {
    tenantId: periods[0].tenantId,
    unitIds: [...new Set(periods.map((p) => p.unitId))],
    from: new Date(Math.min(...periods.map((p) => p.utcStart.getTime()))),
    to: new Date(Math.max(...periods.map((p) => p.utcEnd.getTime()))),
  };
}

function dateOrNull(value: unknown): Date | null {
  return value === null || value === undefined
    ? null
    : new Date(value as string);
}
