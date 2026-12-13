import { UnitPeriodGrain } from '../../cadence/entities/unit-period-grain.entity';
import { ApprovalDefinition } from '../approvals/approval-catalog';
import type { ApprovalOutcomeSql } from '../approvals/approval-outcomes';
import { LOSS_ACCOUNTING_APPROVERS } from '../loss-accounting/loss-accounting-roles';

/** A request's first row (its own date; a return row starts on the until date): one inbox item per request. */
const FIRST_ROW = '(r.untilDate IS NULL OR r.fromDate < r.untilDate)';

/** A large approval being applied by a worker job (P7 perf C): no longer the approver's to decide. */
const QUEUED_APPROVAL = `EXISTS (SELECT 1 FROM "cadence_rebuild_jobs" j WHERE j."tenant_id" = r.tenantId AND j."request_id" = r.requestId AND j."state" IN ('queued', 'running'))`;

/**
 * The PLA cadence request in the approval inbox (P4 4.2a, A10): one item per request, decided by its request id
 * (`unit-period-grains/requests/<requestId>/approve`), with the rebuild preview in its summary (A22).
 */
export const UNIT_CADENCE_APPROVALS: ApprovalDefinition[] = [
  {
    kind: 'unit-cadence',
    label: 'PLA cadence',
    entity: UnitPeriodGrain,
    roles: LOSS_ACCOUNTING_APPROVERS,
    pending: `r.state = 'proposed' AND ${FIRST_ROW} AND NOT ${QUEUED_APPROVAL}`,
    unit: 'r.unitId',
    author: 'r.createdBy',
    commandId: 'r.requestId',
    title: "concat('PLA cadence · ', r.grain, ' from ', r.fromDate)",
    summary:
      "concat(r.reason, ' · rebuilds ', r.preview->>'currentPeriods', ' periods, ', r.preview->>'openRevisions', ' open revisions')",
    state: 'r.state',
    // a request carries no version number; the decision is addressed by its request id
    version: 'NULL::int',
    href: "'/setup/loss-accounting#pla-cadence'",
    resource: 'unit-period-grains/requests',
    actions: ['approve', 'reject'],
  },
];

/**
 * How a cadence decision is recorded: the first row's approval or rejection (a superseded row was approved). Rows the
 * P4 migration wrote (no request preview) were never an inbox decision.
 */
export const UNIT_CADENCE_OUTCOME: ApprovalOutcomeSql = {
  decided: `r.state IN ('approved', 'rejected', 'superseded') AND ${FIRST_ROW} AND r.preview IS NOT NULL`,
  decision:
    "CASE WHEN r.state = 'rejected' THEN 'rejected' ELSE 'approved' END",
  by: "CASE WHEN r.state = 'rejected' THEN r.rejectedBy ELSE r.approvedBy END",
  at: "CASE WHEN r.state = 'rejected' THEN r.rejectedAt ELSE r.approvedAt END",
  reason: "CASE WHEN r.state = 'rejected' THEN r.rejectionReason END",
  selfDecided:
    "CASE WHEN r.state = 'rejected' THEN r.rejectedBy = r.createdBy ELSE r.approvedBy = r.createdBy END",
};
