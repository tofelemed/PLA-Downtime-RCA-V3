import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { SourceStatusMapping } from '../../periods/entities/source-status-mapping.entity';
import { ActualsAdjustment } from '../../periods/entities/actuals-adjustment.entity';
import { LotDisposition } from '../../quality-dispositions/entities/lot-disposition.entity';
import { UncertaintyBudget } from '../../uncertainty/entities/uncertainty-budget.entity';
import { PlanVersion } from '../../plans/entities/plan-version.entity';
import { periodPlanIdSql } from '../../close/period-plan-sql';
import { ProductionPlan } from '../../production-plan/production-plan.entity';
import { AccountingRevision } from '../../accounting/entities/accounting-revision.entity';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import { PeriodChangeProposal } from '../../reconciliation/entities/period-change-proposal.entity';
import { Rule } from '../../rules/entities/rule.entity';
import { RCA } from '../../rca/rca.entity';
import { RcaStatus } from '../../domain/rca/case-workflow';
import {
  caseParticipantSql,
  CLOSURE_INDEPENDENCE_REASON,
} from '../../rca-case/case-transition-rules';
import { MonthClose } from '../../close/entities/month-close.entity';
import { StopReconciliation } from '../../stop-events/entities/stop-reconciliation.entity';
import { RateImport } from '../../profiles/entities/rate-import.entity';
import { PROFILE_APPROVERS } from '../profiles/profile-roles';
import { PLAN_APPROVERS } from '../plans/plan-roles';
import {
  ADJUSTMENT_APPROVERS,
  REVISION_APPROVERS,
} from '../periods/period-roles';
import { DISPOSITION_APPROVERS } from '../quality-dispositions/disposition-roles';
import { BUDGET_APPROVERS } from '../uncertainty/uncertainty-roles';
import { SOURCE_AUTHORITY_APPROVERS } from '../source-authority/source-authority-roles';
import { LOSS_ACCOUNTING_APPROVERS } from '../loss-accounting/loss-accounting-roles';
import { FINANCE_APPROVERS } from '../valuation/valuation-roles';
import { STOP_DECISION_ROLES } from '../stop-events/stop-event-roles';
import { POSTING_PROPOSER_REASON } from '../../reconciliation/posting-independence';
import { ApprovalDefinition } from './approval-catalog';
import { CLOSURE_REQUESTED, latestClosureStep } from './rca-closure-history';
import { POLICY_APPROVALS } from './policy-approval-workflows';
import { UNIT_CADENCE_APPROVALS } from '../cadence/unit-cadence-approval';

const PERIOD_JOIN = {
  entity: ProductionPeriod,
  alias: 'p',
  on: 'p.id = r.periodId AND p.tenantId = r.tenantId',
};
/** The plan the period page opens under: its plan version's, else its unit's (a declared period's too, UI review 36.1). */
const PERIOD_PLAN = periodPlanIdSql('p');
/** The period workspace section of a record (`/plans/:planId/periods/:periodId/<section>#<anchor>`); My work without a plan. */
const periodHref = (section: string, anchor: string) =>
  `COALESCE('/plans/' || ${PERIOD_PLAN} || '/periods/' || r.periodId || '${section}#' || ${anchor}, '/my-queue')`;
/**
 * The period in words, as every event view names it (UI review 41.2): its operational day, which the page shows short
 * ("17 Oct"), then "Shift A"; a name that says "shift" or the day-grain "Day" stays as it is, no shift no part.
 */
const PERIOD_WORDS = `concat_ws(' · ', p.localDate, CASE WHEN coalesce(p.shiftName, '') = '' THEN NULL WHEN p.shiftName ~* '^day$|shift' THEN p.shiftName ELSE 'Shift ' || p.shiftName END)`;
/** A suggested duplicate by what stopped (UI review 41.2): the kept stop's asset, else its reason; its line gives the start. */
const STOP_NAME = `coalesce((SELECT coalesce(sa.name, sr.name) FROM production_events se LEFT JOIN assets sa ON sa.id = se.asset_id LEFT JOIN reason_codes sr ON sr.id = se.reason_code_id WHERE se.id = r.keptEventId AND se.tenant_id = r.tenantId) || ' stop', 'Stop (not coded)')`;
const PERIOD_TARGET = { periodId: 'r.periodId', planId: PERIOD_PLAN };
const REVISION_TARGET = { ...PERIOD_TARGET, revision: 'r.revision' };
/**
 * The period of a disposition's production start on its unit (dispositions are listed per period). A unit's current
 * periods never overlap (the partial EX_production_periods_unit_no_overlap, A05 / D(b)), so at most one holds the start; it opens under its plan by the
 * one rule, a declared period's included (`periodPlanIdSql`, UI review 41.5).
 */
const DISPOSITION_PERIOD = (column: string) =>
  `(SELECT ${column} FROM "current_production_periods" dp WHERE dp.tenant_id = r.tenantId AND dp.unit_id = r.unitId AND dp.utc_start <= r.productionStart AND dp.utc_end > r.productionStart LIMIT 1)`;
const DISPOSITION_PLAN = periodPlanIdSql('dp');
/** The proposer of the manual change proposal whose acceptance opened the revision (null otherwise). */
const CORRECTION_PROPOSER =
  "(SELECT (cp.detail->'manual'->>'proposedBy')::uuid FROM period_change_proposals cp WHERE cp.tenant_id = r.tenantId AND cp.created_revision_id = r.id ORDER BY cp.created_at LIMIT 1)";
const monthHref = (step: string) =>
  `'/month-close?month=' || r.monthKey || '#close-step-${step}'`;
/** The case status a closure request stores (typed, so a renamed status fails the build, not the inbox). */
const CLOSURE_REVIEW: RcaStatus = 'Closure Review';
/**
 * The last closure request in the investigation's history: a returned closure or a reopened investigation clears the
 * case's request columns, and its decided read still names who asked and when (UI review 42.5).
 */
const LAST_CLOSURE_REQUEST = (column: 'actor_id' | 'at') =>
  latestClosureStep(column, [CLOSURE_REQUESTED]);
export const WORKFLOW_APPROVALS: ApprovalDefinition[] = [
  {
    kind: 'plan',
    label: 'Production plan',
    entity: PlanVersion,
    roles: PLAN_APPROVERS,
    pending: "r.approvalState = 'submitted' AND h.currentVersion = r.version",
    unit: 'r.unitId',
    joins: [
      {
        entity: ProductionPlan,
        alias: 'h',
        on: 'h.id = r.planId AND h.tenantId = r.tenantId',
      },
    ],
    title: 'h.name',
    summary: "concat(r.basis, ' · ', r.validFrom, ' – ', r.validTo)",
    state: 'r.approvalState',
    href: "'/planning/plans/' || r.planId || '?version=' || r.version",
    target: { planId: 'r.planId' },
    resource: 'production-plans',
    commandId: 'r.planId',
    actions: ['approve', 'return'],
  },
  {
    kind: 'valuation-policy',
    label: 'Valuation policy',
    entity: AccountingPolicy,
    roles: FINANCE_APPROVERS,
    pending: "r.policyKind = 'valuation_basis' AND r.approvedAt IS NULL",
    title: "'Valuation policy'",
    summary: 'r.body::text',
    state: "'draft'",
    href: "'/finance/policies/' || r.id",
    resource: 'valuation-policies',
    actions: ['approve'],
  },
  {
    kind: 'source-authority',
    label: 'Source priority',
    entity: AccountingPolicy,
    roles: SOURCE_AUTHORITY_APPROVERS,
    pending:
      "r.policyKind = 'source_authority' AND r.approvedAt IS NULL AND r.rejectedAt IS NULL",
    unit: 'r.unitId',
    title: "'Measurement source priority'",
    summary: 'r.body::text',
    state: "'proposed'",
    href: "'/connectivity/source-authority' || CASE WHEN r.unitId IS NOT NULL THEN '?unitId=' || r.unitId ELSE '' END || '#source-authority-version-' || r.id",
    resource: 'source-authority/versions',
    actions: ['approve', 'reject'],
  },
  {
    kind: 'loss-accounting',
    label: 'Loss accounting',
    entity: AccountingPolicy,
    roles: LOSS_ACCOUNTING_APPROVERS,
    pending:
      "r.policyKind = 'loss_accounting' AND r.approvedAt IS NULL AND r.rejectedAt IS NULL",
    unit: 'r.unitId',
    // UI review 41.10: the title names the version, never only the group's own name
    title: "concat('Loss accounting · version ', r.version)",
    summary:
      "concat(r.body->>'grain', ' accounting · ', r.body->>'lossBasis', ' · target: ', r.body->>'targetSource')",
    state: "'proposed'",
    // page 62 Ask 62.2 (owner D24): the record is the Loss accounting card of Plant settings
    href: "'/admin?tab=settings#loss-accounting'",
    resource: 'loss-accounting/versions',
    actions: ['approve', 'reject'],
  },
  ...POLICY_APPROVALS,
  ...UNIT_CADENCE_APPROVALS,
  {
    kind: 'source-status',
    label: 'Source status rules',
    entity: SourceStatusMapping,
    roles: ['production_accountant'],
    pending: "r.state = 'draft'",
    title: "r.sourceSystem || ' status rules'",
    summary: 'r.statuses::text',
    href: "'/connectivity/source-status#status-mapping-' || r.id",
  },
  {
    kind: 'adjustment',
    label: 'Actuals adjustment',
    entity: ActualsAdjustment,
    roles: ADJUSTMENT_APPROVERS,
    pending: "r.state = 'proposed'",
    version: 'NULL::int',
    author: 'r.authorId',
    unit: 'r.unitId',
    title: "r.kind || ' adjustment'",
    summary: "concat(r.quantity, ' ', r.uom, ' · ', r.reason)",
    href: periodHref('/actuals', "'adjustment-' || r.id"),
    target: PERIOD_TARGET,
    joins: [PERIOD_JOIN],
    resource: 'actuals/adjustments',
    actions: ['approve', 'reject'],
  },
  {
    kind: 'disposition',
    label: 'Quality disposition',
    entity: LotDisposition,
    roles: DISPOSITION_APPROVERS,
    pending: "r.state = 'proposed'",
    version: 'NULL::int',
    author: 'r.authorId',
    unit: 'r.unitId',
    title: "r.lotCode || ' · ' || r.dispositionClass",
    summary: "concat(r.quantity, ' ', r.uom, ' · ', r.reason)",
    href: `COALESCE(${DISPOSITION_PERIOD(`'/plans/' || ${DISPOSITION_PLAN} || '/periods/' || dp.id || '/actuals#disposition-' || r.id`)}, '/planning')`,
    target: {
      periodId: DISPOSITION_PERIOD('dp.id::text'),
      planId: DISPOSITION_PERIOD(DISPOSITION_PLAN),
    },
    resource: 'lot-dispositions',
    actions: ['approve', 'reject'],
  },
  {
    kind: 'uncertainty-budget',
    label: 'Uncertainty budget',
    entity: UncertaintyBudget,
    roles: BUDGET_APPROVERS,
    pending: "r.state = 'proposed'",
    version: 'NULL::int',
    author: 'r.authorId',
    unit: 'r.unitId',
    title: "r.boundary || ' budget'",
    summary: "concat(r.calibrationRef, ' · ', r.notes)",
    href: "'/measurement-uncertainty?unitId=' || r.unitId || '#uncertainty-budget-' || r.id",
    resource: 'uncertainty-budgets',
    actions: ['approve', 'reject'],
  },
  {
    kind: 'rule',
    label: 'Rule activation',
    entity: Rule,
    roles: ['manager_approver'],
    pending: 'r.draftDefinition IS NOT NULL AND r.retiredAt IS NULL',
    author: 'r.draftAuthor',
    title: 'r.name',
    summary: 'r.description',
    version: 'r.activeVersion',
    href: "'/master-data/codes-rules/rules/' || r.id",
    resource: 'rules',
    actions: ['activate', 'retire'],
  },
  {
    kind: 'period-review',
    label: 'Period reconciliation',
    entity: AccountingRevision,
    roles: REVISION_APPROVERS,
    pending: "r.lifecycle = 'in_review' AND r.submittedAt IS NOT NULL",
    unit: 'p.unitId',
    author: 'r.submittedBy',
    state: "CASE WHEN r.isStale THEN 'stale' ELSE r.lifecycle::text END",
    version: 'r.revision',
    title: PERIOD_WORDS,
    summary: "concat('Revision ', r.revision, ' · ', r.staleReason)",
    href: periodHref('/review', "'period-review'"),
    target: REVISION_TARGET,
    joins: [PERIOD_JOIN],
  },
  {
    kind: 'finance-posting',
    label: 'Restatement posting',
    entity: AccountingRevision,
    roles: FINANCE_APPROVERS,
    pending:
      "r.lifecycle = 'approved' AND r.supersedesId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM restatement_postings posting WHERE posting.tenant_id = r.tenantId AND posting.revision_id = r.id)",
    unit: 'p.unitId',
    author: 'r.approvedBy',
    state: "'awaiting_posting'",
    version: 'r.revision',
    title: "concat(p.localDate, ' · restatement ', r.revision)",
    summary:
      "'Set the posting date and treatment after reviewing the approved restatement delta'",
    href: periodHref('/review', "'restatement'"),
    target: REVISION_TARGET,
    requester: CORRECTION_PROPOSER,
    ownReason: POSTING_PROPOSER_REASON,
    joins: [PERIOD_JOIN],
  },
  {
    kind: 'change-proposal',
    label: 'Period change proposal',
    entity: PeriodChangeProposal,
    roles: ['production_accountant', 'manager_approver'],
    pending: "r.state = 'open'",
    unit: 'r.unitId',
    title: PERIOD_WORDS,
    author: "(r.detail->'manual'->>'proposedBy')::uuid",
    summary: 'r.trigger',
    href: periodHref('/history', "'change-proposal-' || r.id"),
    target: PERIOD_TARGET,
    joins: [PERIOD_JOIN],
  },
  {
    kind: 'rca-closure',
    label: 'RCA closure',
    entity: RCA,
    state: 'r.status',
    roles: ['manager_approver'],
    pending: `r.status = '${CLOSURE_REVIEW}'`,
    unit: 'r.unitId',
    author: `COALESCE(r.closureRequestedBy, ${LAST_CLOSURE_REQUEST('actor_id')})`,
    // UI review 42.6: the request is the closure request, not the investigation's creation
    createdAt: `COALESCE(r.closureRequestedAt, ${LAST_CLOSURE_REQUEST('at')}, r.createdAt)`,
    // CA1: everyone who took part in the investigation, as the closure refuses them (403 SEPARATION_OF_DUTIES)
    requesters: (user) => caseParticipantSql('r', user),
    ownReason: CLOSURE_INDEPENDENCE_REASON,
    title: 'r.title',
    summary: 'r.closureNote',
    href: "'/rca/' || r.id || '#rca-workflow'",
  },
  {
    kind: 'month-materiality',
    label: 'Month materiality review',
    entity: MonthClose,
    roles: ['production_accountant', 'manager_approver', 'finance_approver'],
    pending:
      "r.state = 'quantities_closed' AND r.materialityRequired AND r.materialityReviewedBy IS NULL",
    joins: [
      {
        entity: AccountingPolicy,
        alias: 'pol',
        on: 'pol.id = r.policyId AND pol.tenantId = r.tenantId',
      },
    ],
    author: 'r.quantitiesClosedBy',
    title: "r.monthKey || ' materiality review'",
    summary: "'Review the materiality findings before finance sign-off'",
    href: monthHref('materiality-review'),
    target: { monthKey: 'r.monthKey' },
    ownReason:
      'You closed the quantities; the materiality review needs someone else.',
  },
  {
    kind: 'month-finance',
    label: 'Month finance sign-off',
    entity: MonthClose,
    roles: FINANCE_APPROVERS,
    pending:
      "r.state = 'quantities_closed' AND (NOT r.materialityRequired OR r.materialityReviewedBy IS NOT NULL)",
    author: 'r.quantitiesClosedBy',
    title: "r.monthKey || ' finance sign-off'",
    summary: "'Review quantity close and finance prerequisites'",
    href: monthHref('finance-sign-off'),
    target: { monthKey: 'r.monthKey' },
    ownReason:
      'You closed the quantities; finance sign-off needs someone else.',
  },
  {
    kind: 'month-lock',
    label: 'Month lock',
    entity: MonthClose,
    roles: FINANCE_APPROVERS,
    pending: "r.state = 'finance_signed_off'",
    author: 'r.financeSignedOffBy',
    title: "r.monthKey || ' lock'",
    summary: "'Finance signed off; review prerequisites and lock the month'",
    href: monthHref('lock'),
    target: { monthKey: 'r.monthKey' },
    ownMayDecide: true,
  },
  {
    kind: 'stop-merge',
    label: 'Duplicate stop review',
    entity: StopReconciliation,
    roles: STOP_DECISION_ROLES,
    pending: "r.state = 'suggested'",
    unit: 'r.unitId',
    title: STOP_NAME,
    summary: 'r.suggestionReason',
    href: "'/events/' || r.keptEventId || '?tab=related#stop-merge-' || r.id",
    target: { eventId: 'r.keptEventId' },
  },
  // owner D24, page 53 Ask 53.2: a validated rate import waits for another manager approver
  {
    kind: 'rate-import',
    label: 'Rate import',
    entity: RateImport,
    roles: PROFILE_APPROVERS,
    pending: "r.state = 'awaiting_approval'",
    author: 'r.importedBy',
    title: "concat(initcap(r.kind::text), ' ', r.externalId)",
    summary:
      "concat('Revision ', r.revision, ' · ', coalesce(r.counts->>'rows', '0'), ' lines read')",
    state: "'awaiting_approval'",
    // an import has revisions, not versions: no expected version on its commands
    version: 'NULL::int',
    href: "'/planning/profiles/import?importId=' || r.id",
    resource: 'rate-imports',
    commandId: 'r.id',
    actions: ['approve', 'return'],
    ownReason:
      'You imported this file; another manager approver approves or returns it.',
  },
];
