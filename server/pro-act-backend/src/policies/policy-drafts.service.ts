import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, EntityManager, Repository } from 'typeorm';
import { requireTenantRole } from '../auth/roles/require-tenant-role';
import { requireUnitRole } from '../auth/roles/require-unit-role';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { assertBodyUnitsInScope } from '../periods/period-scope';
import {
  Backdate,
  BackdateRequest,
  parseBackdate,
} from '../periods/policy-backdate';
import { invalid, invalidReference } from '../profiles/profile-errors';
import { assertTenantWideWriter } from '../profiles/profile-scope';
import {
  plantPolicy,
  PlantPolicyBody,
  PlantPolicyDefinition,
  PlantPolicyKind,
} from './plant-policy-kinds';
import { checkedBody } from './policy-body-check';
import {
  lockPolicyScope,
  nextPolicyVersion,
  policyInForce,
  PolicyScope,
  policyScopeOf,
} from './policy-scope-lock';

/** Scope and note of a draft; `unitId` absent = the plant-wide version. A backdate is checked again at approval. */
export interface PolicyDraftScope extends BackdateRequest {
  unitId?: string;
  notes?: string;
}

/**
 * Drafts of the plant rules (D-P6-1, C01): version n+1 of the scope, prepared from the approved version in force
 * (or the kind's template when the scope has none) with `change` applied and checked by the engine's parser. A draft
 * changes nothing until another person approves it (`PolicyDecisionsService`); no other row is touched.
 */
@Injectable()
export class PolicyDraftsService {
  private readonly manager: EntityManager;

  constructor(
    @InjectRepository(AccountingPolicy) rows: Repository<AccountingPolicy>,
  ) {
    this.manager = rows.manager;
  }

  async draft<K extends PlantPolicyKind>(
    context: RequestContext,
    kind: K,
    scope: PolicyDraftScope,
    change: (base: PlantPolicyBody<K>) => PlantPolicyBody<K>,
  ): Promise<AccountingPolicy> {
    const tenantId = requireTenantId(context);
    const definition = plantPolicy(kind);
    assertScopeAllowed(definition, scope.unitId);
    const backdate = parseBackdate(scope, new Date());
    return this.manager.transaction(async (manager) => {
      await this.assertWriter(manager, context, definition, scope.unitId);
      const target = policyScopeOf(tenantId, kind, scope.unitId ?? null);
      await lockPolicyScope(manager, target);
      const base = await policyInForce(manager, target, new Date());
      const start = base ? checkedBody(kind, base.body) : definition.template();
      const row = draftRow(target, {
        body: jsonOf(checkedBody(kind, change(start))),
        version: await nextPolicyVersion(manager, target),
        basedOnId: base?.id ?? null,
        backdate,
        notes: scope.notes,
        userId: context.userId,
      });
      return manager.save(manager.create(AccountingPolicy, row));
    });
  }

  /** A writer of the kind on the unit, or at plant scope with a plant-wide grant for a plant-wide version. */
  private async assertWriter<T extends object>(
    manager: EntityManager,
    context: RequestContext,
    definition: PlantPolicyDefinition<T>,
    unitId: string | undefined,
  ): Promise<void> {
    const tenantId = requireTenantId(context);
    if (!unitId) {
      assertTenantWideWriter(context, tenantId);
      requireTenantRole(context, definition.writers);
      return;
    }
    assertBodyUnitsInScope(context, [unitId], 'unitId');
    const rows = await manager.query<unknown[]>(
      `SELECT 1 FROM "units" WHERE "id" = $1 AND "tenant_id" = $2`,
      [unitId, tenantId],
    );
    if (rows.length === 0) throw invalidReference('unitId', 'unit');
    await requireUnitRole(manager, context, unitId, definition.writers);
  }
}

interface DraftFacts {
  body: Record<string, unknown>;
  version: number;
  basedOnId: string | null;
  backdate: Backdate | null;
  notes: string | undefined;
  userId: string | null;
}

/** 422 PLANT_WIDE_POLICY: a plant-scoped kind has no unit versions (the plant-scoped DTOs have no unitId). */
function assertScopeAllowed<T extends object>(
  definition: PlantPolicyDefinition<T>,
  unitId: string | undefined,
): void {
  if (!unitId || definition.scope !== 'plant') return;
  throw invalid(
    'PLANT_WIDE_POLICY',
    `${definition.label} is set for the whole plant, never per unit`,
  );
}

/** The draft row: not approved, effective from its requested backdate or now (set again at approval). */
function draftRow(
  scope: PolicyScope,
  facts: DraftFacts,
): DeepPartial<AccountingPolicy> {
  return {
    tenantId: scope.tenantId,
    policyKind: scope.kind,
    unitId: scope.unitId,
    scopeKey: scope.scopeKey,
    version: facts.version,
    body: facts.body,
    effectiveFrom: facts.backdate?.effectiveFrom ?? new Date(),
    effectiveTo: null,
    approvedBy: null,
    approvedAt: null,
    basedOnId: facts.basedOnId,
    notes: facts.notes?.trim() || null,
    requestedEffectiveFrom: facts.backdate?.effectiveFrom ?? null,
    backdateReason: facts.backdate?.reason ?? null,
    createdBy: facts.userId,
    updatedBy: facts.userId,
  };
}

/** A parsed body as the stored jsonb object. */
function jsonOf(body: object): Record<string, unknown> {
  return { ...body };
}
