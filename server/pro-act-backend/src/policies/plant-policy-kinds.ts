import { CoverageGatePolicy } from '../domain/actuals/period/period-actuals.types';
import {
  monthCloseDefault,
  MonthClosePolicy,
  parseMonthClosePolicy,
} from '../domain/close/month-close-policy';
import {
  parseReconciliationSla,
  RECONCILIATION_SLA_DEFAULT,
  ReconciliationSlaPolicy,
} from '../domain/close/sla-policy';
import {
  parseRcaPolicy,
  RCA_POLICY_DEFAULT,
  RcaPolicy,
} from '../domain/rca/rca-policy';
import {
  parseWorkReminderPolicy,
  WORK_REMINDER_DEFAULT,
  WorkReminderPolicy,
} from '../domain/notifications/work-reminder-policy';
import {
  OEE_POLICY_DEFAULT,
  OeePolicy,
  parseOeePolicy,
  parseReconciliationTolerance,
  RECONCILIATION_TOLERANCE_DEFAULT,
  ReconciliationTolerance,
} from '../periods/engine-policy-bodies';
import {
  COVERAGE_GATE_DEFAULT,
  parseCoverageGate,
} from '../periods/policy-bodies';
import {
  OEE_RCA_RULE_ROLES,
  PLANT_RULE_APPROVERS,
  PLANT_RULE_WRITERS,
  WORK_REMINDER_APPROVERS,
  WORK_REMINDER_WRITERS,
} from './plant-policy-roles';

/** The plant rules of the generic maker-checker module (D-P6-1); loss accounting and source authority keep their own. */
export const PLANT_POLICY_KINDS = [
  'month_close',
  'reconciliation_sla',
  'coverage_gate',
  'reconciliation_tolerance',
  'oee_policy',
  'rca_policy',
  'work_reminders',
] as const;
export type PlantPolicyKind = (typeof PLANT_POLICY_KINDS)[number];

/** The parsed body of each plant-rule kind. */
interface PlantPolicyBodies {
  month_close: MonthClosePolicy;
  reconciliation_sla: ReconciliationSlaPolicy;
  coverage_gate: CoverageGatePolicy;
  reconciliation_tolerance: ReconciliationTolerance;
  oee_policy: OeePolicy;
  rca_policy: RcaPolicy;
  work_reminders: WorkReminderPolicy;
}
export type PlantPolicyBody<K extends PlantPolicyKind> = PlantPolicyBodies[K];

export interface PlantPolicyDefinition<T extends object> {
  kind: PlantPolicyKind;
  /** the rule's name on screens, in messages and in the approval inbox */
  label: string;
  /** `plant`: one version sequence for the whole plant; `plant_or_unit`: a unit may have its own */
  scope: 'plant' | 'plant_or_unit';
  /** the parser the engine applies (throws its kind's body error) */
  parse(body: unknown): T;
  /** the body a scope without any approved version drafts from */
  template(): T;
  writers: readonly string[];
  approvers: readonly string[];
  /** the page where the rule is read and edited */
  href(unitId: string | null): string;
}

type PlantPolicyDefinitions = {
  [K in PlantPolicyKind]: PlantPolicyDefinition<PlantPolicyBody<K>>;
};

/** The plant rule's card on Loss accounting rules (Configuration › Loss accounting & valuation, 10 Dec 2026). */
const settingsHref = (kind: PlantPolicyKind) => () =>
  `/setup/loss-accounting#plant-rule-${kind}`;
const copy =
  <T extends object>(value: T) =>
  (): T =>
    structuredClone(value);

const DEFINITIONS: PlantPolicyDefinitions = {
  month_close: {
    kind: 'month_close',
    label: 'Month close',
    scope: 'plant',
    parse: parseMonthClosePolicy,
    template: monthCloseDefault,
    writers: PLANT_RULE_WRITERS,
    approvers: PLANT_RULE_APPROVERS,
    href: settingsHref('month_close'),
  },
  reconciliation_sla: {
    kind: 'reconciliation_sla',
    label: 'Reconciliation deadlines',
    scope: 'plant',
    parse: parseReconciliationSla,
    template: copy(RECONCILIATION_SLA_DEFAULT),
    writers: PLANT_RULE_WRITERS,
    approvers: PLANT_RULE_APPROVERS,
    href: settingsHref('reconciliation_sla'),
  },
  coverage_gate: {
    kind: 'coverage_gate',
    label: 'Coverage gate',
    scope: 'plant_or_unit',
    parse: parseCoverageGate,
    template: copy(COVERAGE_GATE_DEFAULT),
    writers: PLANT_RULE_WRITERS,
    approvers: PLANT_RULE_APPROVERS,
    href: settingsHref('coverage_gate'),
  },
  reconciliation_tolerance: {
    kind: 'reconciliation_tolerance',
    label: 'Tolerance and coding gates',
    scope: 'plant_or_unit',
    parse: parseReconciliationTolerance,
    template: copy(RECONCILIATION_TOLERANCE_DEFAULT),
    writers: PLANT_RULE_WRITERS,
    approvers: PLANT_RULE_APPROVERS,
    href: settingsHref('reconciliation_tolerance'),
  },
  oee_policy: {
    kind: 'oee_policy',
    label: 'OEE rules',
    scope: 'plant_or_unit',
    parse: parseOeePolicy,
    template: copy(OEE_POLICY_DEFAULT),
    writers: OEE_RCA_RULE_ROLES,
    approvers: OEE_RCA_RULE_ROLES,
    href: (unitId) =>
      `/master-data/stop-policy${unitId ? `?unitId=${unitId}` : ''}`,
  },
  rca_policy: {
    kind: 'rca_policy',
    label: 'RCA triggers',
    scope: 'plant_or_unit',
    parse: parseRcaPolicy,
    template: copy(RCA_POLICY_DEFAULT),
    writers: OEE_RCA_RULE_ROLES,
    approvers: OEE_RCA_RULE_ROLES,
    href: () => '/events/rca-triggers',
  },
  work_reminders: {
    kind: 'work_reminders',
    label: 'Work reminders',
    scope: 'plant',
    parse: parseWorkReminderPolicy,
    template: copy(WORK_REMINDER_DEFAULT),
    writers: WORK_REMINDER_WRITERS,
    approvers: WORK_REMINDER_APPROVERS,
    href: settingsHref('work_reminders'),
  },
};

/** The definition of a plant-rule kind. */
export function plantPolicy<K extends PlantPolicyKind>(
  kind: K,
): PlantPolicyDefinition<PlantPolicyBody<K>> {
  return DEFINITIONS[kind];
}

export function isPlantPolicyKind(value: unknown): value is PlantPolicyKind {
  return (PLANT_POLICY_KINDS as readonly unknown[]).includes(value);
}
