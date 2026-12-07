import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import {
  PLANT_POLICY_KINDS,
  plantPolicy,
  PlantPolicyKind,
} from '../../policies/plant-policy-kinds';
import { ApprovalDefinition } from './approval-catalog';
import type { ApprovalOutcomeSql } from './approval-outcomes';
import type { FamilyKind } from './changes/family-changes';

/** The approval-inbox kind of each plant rule (the `/approvals/:kind/:id` address and the inbox filter). */
const INBOX_KINDS: Readonly<Record<PlantPolicyKind, string>> = {
  month_close: 'month-close-policy',
  reconciliation_sla: 'reconciliation-sla-policy',
  coverage_gate: 'coverage-gate-policy',
  reconciliation_tolerance: 'tolerance-policy',
  oee_policy: 'oee-policy',
  rca_policy: 'rca-policy',
  work_reminders: 'work-reminder-policy',
};

/** Stands for the unit id in a rule's page address. */
const UNIT_SLOT = '{unitId}';

const sqlText = (value: string) => `'${value.replace(/'/g, "''")}'`;

/** The rule's page address as SQL on alias `r`, by the registry's own `href` (the unit id put in where it goes). */
function hrefSql(kind: PlantPolicyKind): string {
  const rule = plantPolicy(kind);
  const href = (unitId: string | null) => rule.href(unitId);
  const plant = sqlText(href(null));
  const unit = `replace(${sqlText(href(UNIT_SLOT))}, ${sqlText(UNIT_SLOT)}, (r.unitId)::text)`;
  return `CASE WHEN r.unitId IS NULL THEN ${plant} ELSE ${unit} END`;
}

function definitionOf(kind: PlantPolicyKind): ApprovalDefinition {
  const rule = plantPolicy(kind);
  return {
    kind: INBOX_KINDS[kind],
    label: rule.label,
    entity: AccountingPolicy,
    roles: rule.approvers,
    pending: `r.policyKind = '${kind}' AND r.approvedAt IS NULL AND r.rejectedAt IS NULL`,
    unit: 'r.unitId',
    title: `concat(${sqlText(`${rule.label} · version `)}, r.version)`,
    summary: 'r.body::text',
    state: "'proposed'",
    href: hrefSql(kind),
    resource: 'policy-versions',
    actions: ['approve', 'reject'],
  };
}

/** The inbox definitions of the seven plant rules (D-P6-1), generated from the registry. */
export const POLICY_APPROVALS: ApprovalDefinition[] =
  PLANT_POLICY_KINDS.map(definitionOf);

const byInboxKind = <T>(value: (kind: PlantPolicyKind) => T) =>
  Object.fromEntries(
    PLANT_POLICY_KINDS.map((kind) => [INBOX_KINDS[kind], value(kind)]),
  );

/** How a plant-rule decision is recorded (approve or reject), for each inbox kind: the shared policy outcome. */
export function policyOutcomes(
  outcome: ApprovalOutcomeSql,
): Record<string, ApprovalOutcomeSql> {
  return byInboxKind(() => outcome);
}

/** "Month close" reads "month close" after a word; "OEE rules" and "RCA triggers" keep their capitals. */
const midSentence = (words: string) =>
  /^[A-Z]{2}/.test(words)
    ? words
    : words.charAt(0).toLowerCase() + words.slice(1);

/** The change set of each plant-rule inbox kind, against the approved version it was based on. */
export function policyChangeKinds(
  make: (label: string) => FamilyKind,
): Record<string, FamilyKind> {
  return byInboxKind((kind) =>
    make(`Approved ${midSentence(plantPolicy(kind).label)}`),
  );
}
