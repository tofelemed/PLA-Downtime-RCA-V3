/**
 * Who drafts and who approves the plant rules of `src/policies/` (D-P6-1). Month close, reconciliation deadlines,
 * coverage gate and tolerance: production accounting or plant management. OEE rules and RCA triggers: plant
 * management only, as their routes are today. Work reminders: the plant administrator or plant management drafts,
 * plant management approves. A draft's author never decides it, unless a SuperAdmin (D-P6-2).
 */
export const PLANT_RULE_WRITERS = [
  'production_accountant',
  'manager_approver',
] as const;

export const PLANT_RULE_APPROVERS = [
  'production_accountant',
  'manager_approver',
] as const;

export const OEE_RCA_RULE_ROLES = ['manager_approver'] as const;

export const WORK_REMINDER_WRITERS = [
  'TenantAdmin',
  'manager_approver',
] as const;

export const WORK_REMINDER_APPROVERS = ['manager_approver'] as const;

type ApproverRole =
  | (typeof PLANT_RULE_APPROVERS)[number]
  | (typeof OEE_RCA_RULE_ROLES)[number];

/** Every approver role of any plant-rule kind: the `@Roles` of the shared decision routes (the service checks the kind's own list). */
export const ALL_PLANT_RULE_APPROVERS: readonly ApproverRole[] = [
  ...new Set<ApproverRole>([
    ...PLANT_RULE_APPROVERS,
    ...OEE_RCA_RULE_ROLES,
    ...WORK_REMINDER_APPROVERS,
  ]),
];
