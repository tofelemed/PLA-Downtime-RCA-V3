import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { requireTenantRole } from '../auth/roles/require-tenant-role';
import { requireUnitRole } from '../auth/roles/require-unit-role';
import { AuditDraft, appendAudit } from '../common/audit/audit-trail';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { isSelfDecision } from '../domain/approvals/self-decision';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { Backdate } from '../periods/policy-backdate';
import {
  assertNotAuthor,
  invalidTransition,
  notFound,
} from '../profiles/profile-errors';
import { assertTenantWideWriter } from '../profiles/profile-scope';
import { versionStateOf } from '../v2/source-authority/source-authority-v2.view';
import {
  isPlantPolicyKind,
  PLANT_POLICY_KINDS,
  plantPolicy,
  PlantPolicyDefinition,
  PlantPolicyKind,
} from './plant-policy-kinds';
import {
  lockPolicyScope,
  policyInForce,
  PolicyScope,
  policyScopeOf,
} from './policy-scope-lock';
import { policyStart } from './policy-start';
import { assertNotBudgetAuthor } from './tolerance-budget-duties';

const WHAT = 'plant rule version';

interface Decision {
  kind: 'approved' | 'rejected';
  reason?: string;
}

type Apply = (
  manager: EntityManager,
  draft: AccountingPolicy,
  scope: PolicyScope,
) => Promise<void>;

/**
 * Maker-checker decisions on plant-rule drafts (D-P6-1, D-P6-2). Only an approver of the draft's kind decides, and
 * never its author unless an authenticated SuperAdmin (the version then reads `selfDecided`, owner N3 revised).
 * Approval puts the draft in force from now (or its re-checked commissioning backdate; a plant's first version of a
 * kind from the plant's beginning, `policyStart`) and ends the scope's open
 * approved version there; a draft prepared from a version no longer in force is refused (409 STALE_DRAFT).
 * A tolerance citing an uncertainty budget is never approved by that budget's author (SME E4).
 */
@Injectable()
export class PolicyDecisionsService {
  private readonly manager: EntityManager;

  constructor(
    @InjectRepository(AccountingPolicy) rows: Repository<AccountingPolicy>,
  ) {
    this.manager = rows.manager;
  }

  approve(
    context: RequestContext,
    id: string,
    reason?: string,
  ): Promise<AccountingPolicy> {
    return this.decide(context, id, { kind: 'approved', reason }, (m, d, s) =>
      this.applyApproval(context, m, d, s),
    );
  }

  reject(
    context: RequestContext,
    id: string,
    reason: string,
  ): Promise<AccountingPolicy> {
    const decision = { kind: 'rejected' as const, reason };
    return this.decide(context, id, decision, async (manager, draft) => {
      await manager.update(AccountingPolicy, draft.id, {
        rejectedBy: context.userId,
        rejectedAt: new Date(),
        rejectionReason: reason.trim(),
        updatedBy: context.userId,
      });
    });
  }

  /** Kind, role, scope lock, state and author checks, then the decision and its audit row, in one transaction. */
  private decide(
    context: RequestContext,
    id: string,
    decision: Decision,
    apply: Apply,
  ): Promise<AccountingPolicy> {
    const tenantId = requireTenantId(context);
    return this.manager.transaction(async (manager) => {
      const found = await this.find(manager, context, id);
      const definition = plantPolicy(found.kind);
      await this.assertApprover(manager, context, definition, found.row);
      const scope = scopeOf(found.row);
      await lockScopes(manager, scope);
      const draft = await manager.findOneByOrFail(AccountingPolicy, {
        id,
        tenantId,
      });
      const state = versionStateOf(draft);
      if (state !== 'proposed') {
        throw invalidTransition(WHAT, state, decision.kind);
      }
      assertNotAuthor(
        draft,
        context.userId,
        definition.label,
        context.isSuperAdmin,
      );
      await apply(manager, draft, scope);
      await appendAudit(manager, [auditOf(context, draft, decision)]);
      return manager.findOneByOrFail(AccountingPolicy, { id, tenantId });
    });
  }

  /** The draft must still build on the version in force; it then replaces it from its start (`policyStart`). */
  private async applyApproval(
    context: RequestContext,
    manager: EntityManager,
    draft: AccountingPolicy,
    scope: PolicyScope,
  ): Promise<void> {
    await assertNotBudgetAuthor(manager, context, draft);
    const now = new Date();
    const inForce = await policyInForce(manager, scope, now);
    if ((inForce?.id ?? null) !== draft.basedOnId) throw staleDraft(inForce);
    const from = await policyStart(
      manager,
      scope,
      requestedBackdate(draft),
      now,
    );
    await manager.query(
      `UPDATE "accounting_policies" SET "effective_to" = $4, "updated_by" = $5
        WHERE "tenant_id" = $1 AND "policy_kind" = $2 AND "scope_key" = $3
          AND "approved_at" IS NOT NULL AND "effective_to" IS NULL AND "effective_from" < $4`,
      [scope.tenantId, scope.kind, scope.scopeKey, from, context.userId],
    );
    await manager.update(AccountingPolicy, draft.id, {
      effectiveFrom: from,
      approvedBy: context.userId,
      approvedAt: now,
      updatedBy: context.userId,
    });
  }

  /** A plant-rule version of the tenant in the caller's scope; any other id (another kind included) is 404. */
  private async find(
    manager: EntityManager,
    context: RequestContext,
    id: string,
  ): Promise<{ row: AccountingPolicy; kind: PlantPolicyKind }> {
    const row = await scopedQuery(
      manager.getRepository(AccountingPolicy),
      'p',
      { context, unitProperty: 'unitId' },
    )
      .andWhere('p.id = :id AND p.policyKind IN (:...kinds)', {
        id,
        kinds: PLANT_POLICY_KINDS,
      })
      .getOne();
    if (!row || !isPlantPolicyKind(row.policyKind)) {
      throw notFound('Plant rule version');
    }
    return { row, kind: row.policyKind };
  }

  /** An approver of the kind on the version's unit, or at plant scope with a plant-wide grant. */
  private async assertApprover<T extends object>(
    manager: EntityManager,
    context: RequestContext,
    definition: PlantPolicyDefinition<T>,
    row: AccountingPolicy,
  ): Promise<void> {
    if (row.unitId) {
      await requireUnitRole(manager, context, row.unitId, definition.approvers);
      return;
    }
    assertTenantWideWriter(context, row.tenantId);
    requireTenantRole(context, definition.approvers);
  }
}

/**
 * The scope lock of the draft. A unit draft is checked against the version in force for the unit, which may be
 * the plant's row, so it also takes the plant lock (first, fixed order) and a concurrent plant approval waits.
 */
async function lockScopes(
  manager: EntityManager,
  scope: PolicyScope,
): Promise<void> {
  if (scope.unitId) {
    await lockPolicyScope(
      manager,
      policyScopeOf(scope.tenantId, scope.kind, null),
    );
  }
  await lockPolicyScope(manager, scope);
}

const scopeOf = (row: AccountingPolicy): PolicyScope => ({
  tenantId: row.tenantId,
  kind: row.policyKind,
  scopeKey: row.scopeKey,
  unitId: row.unitId,
});

/** The commissioning backdate a draft carries, checked again at approval. */
function requestedBackdate(draft: AccountingPolicy): Backdate | null {
  if (!draft.requestedEffectiveFrom) return null;
  return {
    effectiveFrom: new Date(draft.requestedEffectiveFrom),
    reason: draft.backdateReason ?? '',
  };
}

function staleDraft(inForce: AccountingPolicy | null): ConflictException {
  return new ConflictException({
    code: 'STALE_DRAFT',
    message: inForce
      ? `version ${inForce.version} came into force after this draft was prepared; draft again from it`
      : 'the version this draft was prepared from is no longer in force; draft again',
  });
}

function auditOf(
  context: RequestContext,
  draft: AccountingPolicy,
  decision: Decision,
): AuditDraft {
  return {
    tenantId: draft.tenantId,
    actorId: context.userId,
    action: `policy.${draft.policyKind}.${decision.kind}`,
    entityType: 'accounting_policy',
    entityId: draft.id,
    revision: draft.version,
    reason: decision.reason?.trim() || null,
    correlationId: context.correlationId || null,
    detail: {
      unitId: draft.unitId,
      scopeKey: draft.scopeKey,
      requestedEffectiveFrom: draft.requestedEffectiveFrom
        ? new Date(draft.requestedEffectiveFrom).toISOString()
        : null,
      backdateReason: draft.backdateReason,
      // owner N3 revised: a SuperAdmin deciding their own draft is marked in the audit row itself
      selfDecided: isSelfDecision(context.userId, [draft.createdBy]),
    },
  };
}
