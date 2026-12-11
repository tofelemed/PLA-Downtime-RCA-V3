import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  MonthClosePolicy,
  parseMonthClosePolicy,
} from '../domain/close/month-close-policy';
import {
  parseReconciliationSla,
  ReconciliationSlaPolicy,
} from '../domain/close/sla-policy';
import {
  parseWorkReminderPolicy,
  WorkReminderPolicy,
} from '../domain/notifications/work-reminder-policy';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { policyNotInForce } from '../policies/policy-not-in-force';

export interface PolicyInForce<T> {
  policy: T;
  id: string;
  version: number;
}

type WorkflowKind = 'month_close' | 'reconciliation_sla' | 'work_reminders';

const toPolicy = <T>(
  row: AccountingPolicy,
  parse: (body: unknown) => T,
): PolicyInForce<T> => ({
  policy: parse(row.body),
  id: row.id,
  version: row.version,
});

/**
 * Plant-wide workflow policies — `month_close` (SME R1 / R4), `reconciliation_sla` (R3 / R6) and `work_reminders`
 * (decision 26):
 * the approved tenant-wide version in force at an instant, else 422 POLICY_NOT_APPROVED (owner N4; a read never
 * seeds, C04). The month close month calendar and weekend are plant settings, not policy (Task 1.6, A25).
 */
@Injectable()
export class WorkflowPoliciesService {
  async monthClose(
    manager: EntityManager,
    tenantId: string,
    at: Date,
  ): Promise<PolicyInForce<MonthClosePolicy>> {
    const row = await this.inForce(manager, tenantId, 'month_close', at);
    return toPolicy(row, parseMonthClosePolicy);
  }

  /** The version a month close was first acted on under (its deadlines stay with it). */
  async monthCloseVersion(
    manager: EntityManager,
    id: string,
  ): Promise<PolicyInForce<MonthClosePolicy>> {
    const row = await manager.findOneByOrFail(AccountingPolicy, { id });
    return toPolicy(row, parseMonthClosePolicy);
  }

  async sla(
    manager: EntityManager,
    tenantId: string,
    at: Date,
  ): Promise<PolicyInForce<ReconciliationSlaPolicy>> {
    const row = await this.inForce(manager, tenantId, 'reconciliation_sla', at);
    return toPolicy(row, parseReconciliationSla);
  }

  /** The reminder timings of the plant at `at` (decision 26). */
  async reminders(
    manager: EntityManager,
    tenantId: string,
    at: Date,
  ): Promise<PolicyInForce<WorkReminderPolicy>> {
    const row = await this.inForce(manager, tenantId, 'work_reminders', at);
    return toPolicy(row, parseWorkReminderPolicy);
  }

  private async inForce(
    manager: EntityManager,
    tenantId: string,
    kind: WorkflowKind,
    at: Date,
  ): Promise<AccountingPolicy> {
    const found = await this.find(manager, tenantId, kind, at);
    if (found) return found;
    throw await policyNotInForce(manager, { tenantId, unitId: null, kind, at });
  }

  private find(
    manager: EntityManager,
    tenantId: string,
    kind: WorkflowKind,
    at: Date,
  ): Promise<AccountingPolicy | null> {
    return manager
      .getRepository(AccountingPolicy)
      .createQueryBuilder('p')
      .where('p.tenantId = :tenantId AND p.policyKind = :kind', {
        tenantId,
        kind,
      })
      .andWhere('p.unitId IS NULL AND p.approvedAt IS NOT NULL')
      .andWhere(
        'p.effectiveFrom <= :at AND (p.effectiveTo IS NULL OR p.effectiveTo > :at)',
        { at },
      )
      .orderBy('p.version', 'DESC')
      .getOne();
  }
}
