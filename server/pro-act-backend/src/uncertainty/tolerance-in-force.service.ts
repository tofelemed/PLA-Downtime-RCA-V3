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
   * The unit's own unit of measure (`units.unit_of_measure`): the unit an absolute value is in, so a tolerance that
   * names no budget still shows it (UI review 38.6). Null when the unit names none, never a guessed unit.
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
    const uom = await this.unitOfMeasure(tenantId, unitId);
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

  /** The unit's unit of measure, trimmed; null when it names none (served by the units primary key). */
  private async unitOfMeasure(
    tenantId: string,
    unitId: string,
  ): Promise<string | null> {
    const [row]: Array<{ unit_of_measure: string | null }> =
      await this.manager.query(
        `SELECT "unit_of_measure" FROM "units" WHERE "id" = $1 AND "tenant_id" = $2`,
        [unitId, tenantId],
      );
    const uom = row?.unit_of_measure?.trim();
    return uom ? uom : null;
  }
}
