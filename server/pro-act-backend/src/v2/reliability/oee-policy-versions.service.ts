import { Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { AccountingPoliciesService } from '../../periods/accounting-policies.service';
import { OeePolicy, parseOeePolicy } from '../../periods/engine-policy-bodies';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { assertBodyUnitsInScope } from '../../periods/period-scope';
import { BackdateRequest } from '../../periods/policy-backdate';
import { PolicyDraftsService } from '../../policies/policy-drafts.service';
import { invalidReference } from '../../profiles/profile-errors';

const KIND = 'oee_policy';
/** No unit has this id: resolving with it reads the tenant-wide version only. */
const NO_UNIT = '00000000-0000-0000-0000-000000000000';

export interface PolicyInForce {
  row: AccountingPolicy;
  body: OeePolicy;
}

/**
 * Scope and note of a new version; `unitId` absent = the tenant-wide version. `effectiveFrom` (with
 * `backdateReason`) is the commissioning backdate (owner, 18 Oct 2026); absent = effective at approval.
 */
export interface PolicyVersionScope extends BackdateRequest {
  unitId?: string;
  notes?: string;
}

/**
 * `oee_policy` versions written over HTTP (SME D6 micro-stops, 2.5.6 transition allowance, D5 stop events): the
 * version in force for a unit (its override, else tenant-wide), and a proposed version n+1 of a scope with the
 * change applied to the approved version in force (C02). The draft changes nothing until a second person approves
 * it at `POST /v2/policy-versions/{id}/approve` (a SuperAdmin may approve its own, owner N3 revised); approval
 * then ends the previous version, and periods already calculated keep the version they used.
 */
@Injectable()
export class OeePolicyVersionsService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly policies: AccountingPoliciesService,
    private readonly drafts: PolicyDraftsService,
  ) {}

  async current(
    context: RequestContext,
    unitId: string | undefined,
    manager: EntityManager = this.manager,
  ): Promise<PolicyInForce> {
    const tenantId = requireTenantId(context);
    if (unitId) await this.assertUnit(context, tenantId, unitId);
    const engine = await this.policies.resolveEngine(
      manager,
      { tenantId, unitId: unitId ?? NO_UNIT },
      new Date(),
    );
    const ref = engine.refs.find((r) => r.kind === KIND);
    const row = await manager.findOneByOrFail(AccountingPolicy, {
      id: ref?.id,
      tenantId,
    });
    return { row, body: engine.oee };
  }

  /**
   * A proposed version n+1 of the scope with `change` applied to the body in force (422 INVALID_POLICY when
   * invalid); `row.approvedAt` is null. The version in force is read first, so the plant's built-in default
   * exists before the first draft of a tenant (a draft alone would hide it from the default seed).
   */
  async write(
    context: RequestContext,
    scope: PolicyVersionScope,
    change: (base: OeePolicy) => OeePolicy,
  ): Promise<PolicyInForce> {
    await this.current(context, scope.unitId);
    const row = await this.drafts.draft(context, KIND, scope, change);
    return { row, body: parseOeePolicy(row.body) };
  }

  private async assertUnit(
    context: RequestContext,
    tenantId: string,
    unitId: string,
  ): Promise<void> {
    assertBodyUnitsInScope(context, [unitId], 'unitId');
    const rows = await this.manager.query<unknown[]>(
      `SELECT 1 FROM "units" WHERE "id" = $1 AND "tenant_id" = $2`,
      [unitId, tenantId],
    );
    if (rows.length === 0) throw invalidReference('unitId', 'unit');
  }
}
