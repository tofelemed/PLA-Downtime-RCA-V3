import { Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { Clock } from '../common/clock/clock';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { AccountingPoliciesService } from '../periods/accounting-policies.service';
import {
  parseReconciliationTolerance,
  ReconciliationTolerance,
} from '../periods/engine-policy-bodies';
import { ProfileReferences } from '../profiles/profile-references';
import {
  ToleranceJustification,
  toleranceJustification,
} from './tolerance-justification';

/**
 * The unit's reconciliation tolerance in force now (page 38 Ask 2, owner D21): its version (the unit's own, else the
 * plant's), mode and value, since when, and the uncertainty budget an absolute tolerance was adopted from with its
 * justification. Null version = the plant has none yet, so the zero default applies (seeded on its first calculation).
 */
export interface ToleranceInForce {
  unitId: string;
  policyId: string | null;
  version: number | null;
  scope: 'unit' | 'plant' | null;
  mode: ReconciliationTolerance['mode'];
  /** absolute: in the unit's quantity unit; percent: a percentage (5 = 5 %); zero: 0 */
  value: number;
  effectiveFrom: string | null;
  uncertaintyBudgetId: string | null;
  justification: ToleranceJustification | null;
  /**
   * The quantity unit of the unit's approved production profiles in force at `asOf` (the single owner of the unit
   * of measure, 6.4c, K7): the unit an absolute value is in, so a tolerance that names no budget still shows it
   * (UI review 38.6). Null when no profile is in force or the profiles in force use several units ("unit of
   * measure not set"), never a guessed unit.
   */
  uom: string | null;
  asOf: string;
}

/** No version yet: the zero default the first calculation seeds. */
const NO_VERSION = {
  policyId: null,
  version: null,
  scope: null,
  mode: 'zero',
  value: 0,
  effectiveFrom: null,
  uncertaintyBudgetId: null,
  justification: null,
} as const;

/** SME E4: reads the tolerance in force for a unit in the caller's scope; never writes (no default is seeded). */
@Injectable()
export class ToleranceInForceService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly references: ProfileReferences,
    private readonly policies: AccountingPoliciesService,
    private readonly clock: Clock,
  ) {}

  async read(
    context: RequestContext,
    unitId: string,
  ): Promise<ToleranceInForce> {
    await this.references.assertUnit(context, unitId);
    const tenantId = requireTenantId(context);
    const now = this.clock.now();
    const row = await this.policies.toleranceInForce(
      this.manager,
      { tenantId, unitId },
      now,
    );
    const uom = await this.unitOfMeasure(tenantId, unitId, now);
    const base = { unitId, uom, asOf: now.toISOString() };
    if (!row) return { ...base, ...NO_VERSION };
    const body = parseReconciliationTolerance(row.body);
    return {
      ...base,
      policyId: row.id,
      version: row.version,
      scope: row.unitId ? 'unit' : 'plant',
      mode: body.mode,
      value: body.value,
      effectiveFrom: new Date(row.effectiveFrom).toISOString(),
      uncertaintyBudgetId: body.uncertaintyBudgetId ?? null,
      justification: await toleranceJustification(
        this.manager,
        tenantId,
        body,
        now,
      ),
    };
  }

  /**
   * The distinct quantity unit of the unit's approved profiles in force at `at`: one → it; none or several → null.
   * Served by `IDX_production_profiles_tenant_unit_product`; two rows are enough to know there are several.
   */
  private async unitOfMeasure(
    tenantId: string,
    unitId: string,
    at: Date,
  ): Promise<string | null> {
    const rows: Array<{ uom: string }> = await this.manager.query(
      `SELECT DISTINCT btrim("quantity_uom") AS "uom" FROM "production_profiles"
        WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "state" = 'approved'
          AND "effective_from" <= $3 AND ("effective_to" IS NULL OR "effective_to" > $3)
          AND NULLIF(btrim("quantity_uom"), '') IS NOT NULL
        LIMIT 2`,
      [tenantId, unitId, at],
    );
    return rows.length === 1 ? rows[0].uom : null;
  }
}
