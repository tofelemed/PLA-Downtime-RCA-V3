import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { requireUnitRole } from '../auth/roles/require-unit-role';
import { Clock } from '../common/clock/clock';
import { RequestContext } from '../common/context/request-context';
import {
  parseReconciliationTolerance,
  ReconciliationTolerance,
} from '../periods/engine-policy-bodies';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { PolicyDraftsService } from '../policies/policy-drafts.service';
import { invalid } from '../profiles/profile-errors';
import { versionStateOf } from '../v2/source-authority/source-authority-v2.view';
import { TOLERANCE_ADOPTERS } from '../v2/uncertainty/uncertainty-roles';
import { UncertaintyBudget } from './entities/uncertainty-budget.entity';
import {
  ToleranceJustification,
  toleranceJustification,
} from './tolerance-justification';
import {
  requireUser,
  UncertaintyBudgetsService,
} from './uncertainty-budgets.service';

const KIND = 'reconciliation_tolerance';

export interface AdoptedTolerance {
  policyId: string;
  version: number;
  unitId: string;
  /** `proposed`: the tolerance is in force once a second person approves it (C02) */
  state: 'proposed' | 'approved' | 'rejected';
  effectiveFrom: Date;
  body: ReconciliationTolerance;
  justification: ToleranceJustification | null;
}

/**
 * SME E4: an explicit decision to make a budget's expanded uncertainty the unit's absolute
 * reconciliation tolerance ("absolute tolerance = expanded uncertainty"). It proposes version n+1 of the
 * unit's `reconciliation_tolerance` (C02, `PolicyDraftsService`), keeping epsilon, the Unaccounted option and
 * the improvement target of the version in force; a second person approves it at
 * `POST /v2/policy-versions/{id}/approve` before it applies. The budget must be approved, in force and not past
 * its review, and the person adopting it is not its author. Nothing ever adopts a budget automatically, so the
 * zero default stays until someone decides; periods already calculated keep their version.
 */
@Injectable()
export class ToleranceAdoptionService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly budgets: UncertaintyBudgetsService,
    private readonly drafts: PolicyDraftsService,
    private readonly clock: Clock,
  ) {}

  async adopt(
    context: RequestContext,
    budgetId: string,
    notes?: string,
  ): Promise<AdoptedTolerance> {
    const user = requireUser(context);
    const budget = await this.budgets.get(context, budgetId);
    await requireUnitRole(
      this.manager,
      context,
      budget.unitId,
      TOLERANCE_ADOPTERS,
    );
    const now = this.clock.now();
    assertAdoptable(budget, user, now, context.isSuperAdmin);
    const value = Number(budget.expandedUncertainty);
    const row = await this.drafts.draft(
      context,
      KIND,
      { unitId: budget.unitId, notes: notes?.trim() || adoptionNote(budget) },
      (base) => ({
        ...base,
        mode: 'absolute',
        value,
        uncertaintyBudgetId: budget.id,
      }),
    );
    return this.adopted(row, budget, now);
  }

  /** The proposed tolerance and the justification its budget gives it. */
  private async adopted(
    row: AccountingPolicy,
    budget: UncertaintyBudget,
    now: Date,
  ): Promise<AdoptedTolerance> {
    const body = parseReconciliationTolerance(row.body);
    return {
      policyId: row.id,
      version: row.version,
      unitId: budget.unitId,
      state: versionStateOf(row),
      effectiveFrom: row.effectiveFrom,
      body,
      justification: await toleranceJustification(
        this.manager,
        budget.tenantId,
        body,
        now,
      ),
    };
  }
}

function assertAdoptable(
  budget: UncertaintyBudget,
  user: string,
  now: Date,
  isSuperAdmin = false,
): void {
  if (!isSuperAdmin && budget.authorId === user) {
    throw new ForbiddenException({
      code: 'SEPARATION_OF_DUTIES',
      message:
        'a budget is adopted as a tolerance by someone other than its author',
    });
  }
  const inForce =
    budget.state === 'approved' &&
    budget.effectiveFrom.getTime() <= now.getTime() &&
    (budget.effectiveTo === null ||
      budget.effectiveTo.getTime() > now.getTime());
  if (!inForce) {
    throw invalid(
      'BUDGET_NOT_IN_FORCE',
      'only an approved budget in force today can justify a tolerance',
    );
  }
  if (budget.reviewDueAt.getTime() <= now.getTime()) {
    throw invalid(
      'BUDGET_REVIEW_OVERDUE',
      'the budget is past its review date; review it before adopting it',
    );
  }
}

/** The version's note when the adopter gives none: the budget it is justified by. */
function adoptionNote(budget: UncertaintyBudget): string {
  return `Absolute tolerance = expanded uncertainty ${budget.expandedUncertainty} ${budget.uom} (k = ${budget.coverageFactor}) of the ${budget.boundary} budget (SME E4).`;
}
