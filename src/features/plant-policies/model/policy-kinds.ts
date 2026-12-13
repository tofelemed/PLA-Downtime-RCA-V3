import { POLICY_CREATE_PATHS } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import { RCA_TRIGGERS_PATH } from '@/features/master-data/components/master-data-sections';
import { OEE_RCA_RULE_ROLES, PLANT_RULE_APPROVERS, PLANT_RULE_WRITERS, READ_ONLY_ROLES, satisfiesAnyRole, WORK_REMINDER_APPROVERS, WORK_REMINDER_WRITERS } from '@/features/auth/server-role-sets';

/** One plant-rule kind on screen (backend registry `src/policies/plant-policy-kinds.ts`). */
export interface PolicyKindDefinition {
  kind: PlantPolicyKind;
  /** the card title, as the approval inbox names the kind */
  label: string;
  /** null: no draft from Plant settings (RCA triggers are written on their own page) */
  createPath: string | null;
  /** the body keys the create route takes, besides `notes`, `unitId` and the commissioning backdate */
  editableKeys: readonly string[];
  /** `plant`: one sequence for the whole plant; `plant_or_unit`: a unit may have its own */
  scope: 'plant' | 'plant_or_unit';
  writers: readonly string[];
  approvers: readonly string[];
  /** where the rule is edited when not here */
  editHref?: string;
}

const def = (kind: PlantPolicyKind, rest: Omit<PolicyKindDefinition, 'kind' | 'createPath'>): PolicyKindDefinition => ({
  kind,
  createPath: POLICY_CREATE_PATHS[kind],
  ...rest,
});

const ACCOUNTING = { writers: PLANT_RULE_WRITERS, approvers: PLANT_RULE_APPROVERS } as const;
const MANAGEMENT = { writers: OEE_RCA_RULE_ROLES, approvers: OEE_RCA_RULE_ROLES } as const;

export const POLICY_KINDS: Readonly<Record<PlantPolicyKind, PolicyKindDefinition>> = {
  month_close: def('month_close', {
    label: 'Month close',
    editableKeys: ['quantitiesCloseWorkingDay', 'financeSignOffWorkingDay', 'blockOnOpenProposals', 'requireCertifiedDays', 'materiality'],
    scope: 'plant',
    ...ACCOUNTING,
  }),
  reconciliation_sla: def('reconciliation_sla', {
    label: 'Reconciliation deadlines',
    editableKeys: ['submitWithinHours', 'approveWithinHours', 'resubmitWithinHours', 'escalations', 'rejectionEscalationCount', 'rejectionEscalationRole'],
    scope: 'plant',
    ...ACCOUNTING,
  }),
  coverage_gate: def('coverage_gate', {
    label: 'Coverage gate',
    editableKeys: ['requiredCoverageRatio', 'allowProportionalEstimate', 'countApprovedSubstitutionsAsAccepted'],
    scope: 'plant_or_unit',
    ...ACCOUNTING,
  }),
  reconciliation_tolerance: def('reconciliation_tolerance', {
    label: 'Tolerance and coding gates',
    editableKeys: ['mode', 'value', 'epsilon', 'allowUnaccountedClassification', 'unaccountedTargetOfShortfall', 'submitGate', 'dayGate', 'bridgeLimits'],
    scope: 'plant_or_unit',
    ...ACCOUNTING,
  }),
  oee_policy: def('oee_policy', {
    label: 'OEE rules',
    editableKeys: ['plannedStopsInsideScheduleReduceAvailability', 'derateComponent', 'overlapAllocation'],
    scope: 'plant_or_unit',
    ...MANAGEMENT,
  }),
  rca_policy: def('rca_policy', {
    label: 'RCA triggers',
    editableKeys: [],
    scope: 'plant_or_unit',
    ...MANAGEMENT,
    editHref: RCA_TRIGGERS_PATH,
  }),
  work_reminders: def('work_reminders', {
    label: 'Work reminders',
    editableKeys: ['dueLeadDays', 'overdueEscalateDays', 'uncodedAgeHours', 'uncodedEscalateHours', 'longStopHours', 'longStopEscalateHours'],
    scope: 'plant',
    writers: WORK_REMINDER_WRITERS,
    approvers: WORK_REMINDER_APPROVERS,
  }),
};

/** The cards of Plant settings, in reading order. */
export const PLANT_RULE_ORDER: readonly PlantPolicyKind[] = ['month_close', 'reconciliation_sla', 'coverage_gate', 'reconciliation_tolerance', 'oee_policy', 'rca_policy', 'work_reminders'];

/** "Applies to" choices of a kind: the whole plant, and one unit where the kind allows a unit's own version. */
export function appliesToOptions(kind: PlantPolicyKind): ReadonlyArray<{ value: 'plant' | 'unit'; label: string }> {
  const plant = { value: 'plant', label: 'The whole plant' } as const;
  return POLICY_KINDS[kind].scope === 'plant' ? [plant] : [plant, { value: 'unit', label: 'One unit' }];
}

const READ_ONLY: readonly string[] = READ_ONLY_ROLES;
const writes = (roles: readonly string[], required: readonly string[]) => roles.some((role) => !READ_ONLY.includes(role)) && satisfiesAnyRole(roles, required);

/** Whether the roles may draft a kind here (the server's `@Roles`; it still decides). */
export function canDraftPolicy(kind: PlantPolicyKind, roles: readonly string[]): boolean {
  const definition = POLICY_KINDS[kind];
  return definition.createPath !== null && writes(roles, definition.writers);
}

/** Whether the roles hold the kind's approver role (separation of duties is applied per version). */
export function canApprovePolicy(kind: PlantPolicyKind, roles: readonly string[]): boolean {
  return writes(roles, POLICY_KINDS[kind].approvers);
}
