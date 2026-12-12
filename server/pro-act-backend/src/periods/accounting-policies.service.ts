import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  CoverageGatePolicy,
  SourceAuthorityPolicy,
} from '../domain/actuals/period/period-actuals.types';
import { PolicyVersionRef } from './entities/actuals-run.entity';
import {
  AccountingPolicy,
  PolicyKind,
} from './entities/accounting-policy.entity';
import {
  parseCoverageGate,
  parseSourceAuthority,
  SOURCE_AUTHORITY_DEFAULT,
} from './policy-bodies';
import {
  OeePolicy,
  parseOeePolicy,
  parseReconciliationTolerance,
  ReconciliationTolerance,
} from './engine-policy-bodies';
import {
  LossAccountingPolicy,
  parseLossAccounting,
} from './loss-accounting-policy';
import { parseRcaPolicy, RcaPolicy } from '../domain/rca/rca-policy';
import { policyNotInForce } from '../policies/policy-not-in-force';

/** Kinds this service resolves; `valuation_basis` is the valuation module's, the workflow kinds `WorkflowPoliciesService`'s. */
type EngineKind = Exclude<
  PolicyKind,
  'valuation_basis' | 'month_close' | 'reconciliation_sla'
>;

/** Policies of the accounting engine (plan 2.5): D04 OEE policy and D06 tolerance, with their versions. */
export interface EnginePolicies {
  oee: OeePolicy;
  tolerance: ReconciliationTolerance;
  lossAccounting: LossAccountingPolicy;
  refs: PolicyVersionRef[];
}

export interface ResolvedPolicies {
  coverageGate: CoverageGatePolicy;
  sourceAuthority: SourceAuthorityPolicy;
  refs: PolicyVersionRef[];
  /** the approved `source_authority` version applied; null when none is in force and the default applies */
  sourceAuthorityId: string | null;
}

/**
 * Versioned accounting policies of plan 2.4 (0.2 design). Resolution: the highest approved version in force at the
 * instant for the unit, else for the tenant; none is 422 POLICY_NOT_APPROVED (owner N4): a read never seeds and no
 * code default stands in (C04). Results record the versions used. One exception, source priority (MQTT
 * simplification, owner decision 2026-12-12): its page is gone and OT sends no measurements, so without an approved
 * version `SOURCE_AUTHORITY_DEFAULT` applies, recorded as no version (no ref, slice `actuals_policy_id` null); an
 * approved version still wins, so stored periods recalculate as before.
 */
/** D-P6-3: a draft or rejected version of any kind never resolves; only approved versions are in force. */
const APPROVED_ONLY = 'p.approvedAt IS NOT NULL';

@Injectable()
export class AccountingPoliciesService {
  async resolve(
    manager: EntityManager,
    scope: { tenantId: string; unitId: string },
    at: Date,
  ): Promise<ResolvedPolicies> {
    const gate = await this.inForce(manager, scope, 'coverage_gate', at);
    const authority = await this.findInForce(
      manager,
      scope,
      'source_authority',
      at,
    );
    const used = authority ? [gate, authority] : [gate];
    return {
      coverageGate: parseCoverageGate(gate.body),
      sourceAuthority: authority
        ? parseSourceAuthority(authority.body)
        : structuredClone(SOURCE_AUTHORITY_DEFAULT),
      refs: used.map((policy) => ({
        id: policy.id,
        kind: policy.policyKind,
        version: policy.version,
      })),
      sourceAuthorityId: authority?.id ?? null,
    };
  }

  /** `oee_policy`, `reconciliation_tolerance` and `loss_accounting` in force for the unit at the instant (plan 2.5). */
  async resolveEngine(
    manager: EntityManager,
    scope: { tenantId: string; unitId: string },
    at: Date,
  ): Promise<EnginePolicies> {
    const oee = await this.inForce(manager, scope, 'oee_policy', at);
    const tolerance = await this.inForce(
      manager,
      scope,
      'reconciliation_tolerance',
      at,
    );
    const lossAccounting = await this.inForce(
      manager,
      scope,
      'loss_accounting',
      at,
    );
    return {
      oee: parseOeePolicy(oee.body),
      tolerance: parseReconciliationTolerance(tolerance.body),
      lossAccounting: parseLossAccounting(lossAccounting.body),
      refs: [oee, tolerance, lossAccounting].map((policy) => ({
        id: policy.id,
        kind: policy.policyKind,
        version: policy.version,
      })),
    };
  }

  /** `rca_policy` in force for the unit at the instant (plan 3.9, D13). */
  async resolveRca(
    manager: EntityManager,
    scope: { tenantId: string; unitId: string },
    at: Date,
  ): Promise<{ policy: RcaPolicy; id: string; version: number }> {
    const found = await this.inForce(manager, scope, 'rca_policy', at);
    return {
      policy: parseRcaPolicy(found.body),
      id: found.id,
      version: found.version,
    };
  }

  /**
   * The `rca_policy` row in force at the instant (plan 3.9 API): the unit's own version, else the
   * tenant-wide one; `unitId: null` reads the tenant-wide version only. None is 422 POLICY_NOT_APPROVED.
   */
  rcaPolicyInForce(
    manager: EntityManager,
    scope: { tenantId: string; unitId: string | null },
    at: Date,
  ): Promise<AccountingPolicy> {
    return this.inForce(manager, scope, 'rca_policy', at);
  }

  /**
   * The `reconciliation_tolerance` row in force for the unit at the instant (the unit's own, else the tenant-wide one),
   * or null when the tenant has none yet. A read: nothing is seeded (page 38, the tolerance in force).
   */
  toleranceInForce(
    manager: EntityManager,
    scope: { tenantId: string; unitId: string },
    at: Date,
  ): Promise<AccountingPolicy | null> {
    return this.findInForce(manager, scope, 'reconciliation_tolerance', at);
  }

  /** The approved source_authority version in force for a unit (slice `actuals_policy_id`); null = the default applies. */
  async sourceAuthorityId(
    manager: EntityManager,
    scope: { tenantId: string; unitId: string },
    at: Date,
  ): Promise<string | null> {
    const found = await this.findInForce(
      manager,
      scope,
      'source_authority',
      at,
    );
    return found?.id ?? null;
  }

  /** The approved version in force, else 422 POLICY_NOT_APPROVED naming the kind (never inserts, C04). */
  private async inForce(
    manager: EntityManager,
    scope: { tenantId: string; unitId: string | null },
    kind: EngineKind,
    at: Date,
  ): Promise<AccountingPolicy> {
    const found = await this.findInForce(manager, scope, kind, at);
    if (found) return found;
    throw await policyNotInForce(manager, { ...scope, kind, at });
  }

  /**
   * The approved version of `kind` in force at the instant: the unit's own highest version, else the tenant-wide
   * one (`unitId: null` reads the tenant-wide version only); null when none. A read: nothing is seeded.
   */
  findInForce(
    manager: EntityManager,
    scope: { tenantId: string; unitId: string | null },
    kind: PolicyKind,
    at: Date,
  ): Promise<AccountingPolicy | null> {
    return manager
      .getRepository(AccountingPolicy)
      .createQueryBuilder('p')
      .where('p.tenantId = :tenantId AND p.policyKind = :kind', {
        tenantId: scope.tenantId,
        kind,
      })
      .andWhere('(p.unitId = :unitId OR p.unitId IS NULL)', {
        unitId: scope.unitId,
      })
      .andWhere(
        'p.effectiveFrom <= :at AND (p.effectiveTo IS NULL OR p.effectiveTo > :at)',
        { at },
      )
      .andWhere(APPROVED_ONLY)
      .orderBy('"p"."unit_id" IS NULL', 'ASC')
      .addOrderBy('p.version', 'DESC')
      .getOne();
  }
}
