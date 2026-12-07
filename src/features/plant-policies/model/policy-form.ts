import type { PlantPolicyKind, PolicyRejectBody } from '@/api/v2/types/plant-policies';
import { type Body, booleanAt, escalationsAt, materialityAt, numberAt, percentOf, shareOf, stringAt } from './policy-body';
import { OEE_CORE_FORM, TOLERANCE_FORM } from './policy-form-engine';
import { type FieldValues, type FormErrors, type KindForm, numberIn, percentProblem, textIn } from './policy-form-fields';

export type { FieldValues, FormErrors } from './policy-form-fields';

/**
 * The draft form of a plant rule: the edited fields as typed (text or a switch), the version it starts from (fields
 * this card does not edit are carried over from it), the scope and a note.
 */
export interface PolicyForm {
  fields: FieldValues;
  base: Body;
  unitId: string | null;
  notes: string;
}

const WORKING_DAY = 'Enter a whole working day from 1 to 20';
const workingDayProblem = (value: number) => (Number.isInteger(value) && value >= 1 && value <= 20 ? null : WORKING_DAY);
const hoursProblem = (value: number) => (value > 0 ? null : 'Enter hours above 0');

const MONTH_CLOSE_FORM: KindForm = {
  init: (base) => ({
    quantitiesCloseWorkingDay: String(numberAt(base, 'quantitiesCloseWorkingDay') ?? ''),
    financeSignOffWorkingDay: String(numberAt(base, 'financeSignOffWorkingDay') ?? ''),
    blockOnOpenProposals: booleanAt(base, 'blockOnOpenProposals', true),
    requireCertifiedDays: booleanAt(base, 'requireCertifiedDays', false),
  }),
  body: (fields, base) => ({
    quantitiesCloseWorkingDay: numberIn(fields, 'quantitiesCloseWorkingDay'),
    financeSignOffWorkingDay: numberIn(fields, 'financeSignOffWorkingDay'),
    blockOnOpenProposals: fields.blockOnOpenProposals === true,
    requireCertifiedDays: fields.requireCertifiedDays === true,
    materiality: materialityAt(base),
  }),
  errors: (fields) => {
    const quantities = numberIn(fields, 'quantitiesCloseWorkingDay');
    const finance = numberIn(fields, 'financeSignOffWorkingDay');
    const financeProblem = workingDayProblem(finance) ?? (finance < quantities ? 'Finance signs off on or after the quantities close' : null);
    return { quantitiesCloseWorkingDay: workingDayProblem(quantities), financeSignOffWorkingDay: financeProblem };
  },
};

const SLA_FORM: KindForm = {
  init: (base) => ({
    submitWithinHours: String(numberAt(base, 'submitWithinHours') ?? ''),
    approveWithinHours: String(numberAt(base, 'approveWithinHours') ?? ''),
    resubmitWithinHours: String(numberAt(base, 'resubmitWithinHours') ?? ''),
    rejectionEscalationCount: String(numberAt(base, 'rejectionEscalationCount') ?? ''),
    rejectionEscalationRole: stringAt(base, 'rejectionEscalationRole') ?? '',
  }),
  body: (fields, base) => ({
    submitWithinHours: numberIn(fields, 'submitWithinHours'),
    approveWithinHours: numberIn(fields, 'approveWithinHours'),
    resubmitWithinHours: numberIn(fields, 'resubmitWithinHours'),
    escalations: escalationsAt(base),
    rejectionEscalationCount: numberIn(fields, 'rejectionEscalationCount'),
    rejectionEscalationRole: textIn(fields, 'rejectionEscalationRole'),
  }),
  errors: (fields) => {
    const submit = numberIn(fields, 'submitWithinHours');
    const approve = numberIn(fields, 'approveWithinHours');
    const count = numberIn(fields, 'rejectionEscalationCount');
    return {
      submitWithinHours: hoursProblem(submit),
      approveWithinHours: hoursProblem(approve) ?? (approve < submit ? 'Approval is due on or after submission' : null),
      resubmitWithinHours: hoursProblem(numberIn(fields, 'resubmitWithinHours')),
      rejectionEscalationCount: Number.isInteger(count) && count >= 1 ? null : 'Enter a whole number of 1 or more',
      rejectionEscalationRole: textIn(fields, 'rejectionEscalationRole') ? null : 'Choose the role told',
    };
  },
};

const COVERAGE_GATE_FORM: KindForm = {
  init: (base) => {
    const ratio = numberAt(base, 'requiredCoverageRatio');
    return {
      requiredCoveragePercent: ratio === null ? '' : String(percentOf(ratio)),
      allowProportionalEstimate: booleanAt(base, 'allowProportionalEstimate', true),
      countApprovedSubstitutionsAsAccepted: booleanAt(base, 'countApprovedSubstitutionsAsAccepted', true),
    };
  },
  body: (fields) => ({
    requiredCoverageRatio: shareOf(numberIn(fields, 'requiredCoveragePercent')),
    allowProportionalEstimate: fields.allowProportionalEstimate === true,
    countApprovedSubstitutionsAsAccepted: fields.countApprovedSubstitutionsAsAccepted === true,
  }),
  errors: (fields) => ({ requiredCoveragePercent: percentProblem(numberIn(fields, 'requiredCoveragePercent')) }),
};

const REMINDER_KEYS = ['dueLeadDays', 'overdueEscalateDays', 'uncodedAgeHours', 'uncodedEscalateHours', 'longStopHours', 'longStopEscalateHours'] as const;
const wholeProblem = (value: number) => (Number.isInteger(value) && value >= 1 ? null : 'Enter a whole number of 1 or more');
const escalationProblem = (first: number, then: number) => wholeProblem(then) ?? (then <= first ? 'Escalate after the first reminder' : null);

const WORK_REMINDER_FORM: KindForm = {
  init: (base) => Object.fromEntries(REMINDER_KEYS.map((key) => [key, String(numberAt(base, key) ?? '')])),
  body: (fields) => Object.fromEntries(REMINDER_KEYS.map((key) => [key, numberIn(fields, key)])),
  errors: (fields) => {
    const value = (key: (typeof REMINDER_KEYS)[number]) => numberIn(fields, key);
    return {
      dueLeadDays: wholeProblem(value('dueLeadDays')),
      overdueEscalateDays: wholeProblem(value('overdueEscalateDays')),
      uncodedAgeHours: wholeProblem(value('uncodedAgeHours')),
      uncodedEscalateHours: escalationProblem(value('uncodedAgeHours'), value('uncodedEscalateHours')),
      longStopHours: wholeProblem(value('longStopHours')),
      longStopEscalateHours: escalationProblem(value('longStopHours'), value('longStopEscalateHours')),
    };
  },
};

/** The form of each kind drafted from Plant settings (RCA triggers have their own page). */
const KIND_FORMS: Readonly<Partial<Record<PlantPolicyKind, KindForm>>> = {
  month_close: MONTH_CLOSE_FORM,
  reconciliation_sla: SLA_FORM,
  coverage_gate: COVERAGE_GATE_FORM,
  reconciliation_tolerance: TOLERANCE_FORM,
  oee_policy: OEE_CORE_FORM,
  work_reminders: WORK_REMINDER_FORM,
};

function kindForm(kind: PlantPolicyKind): KindForm {
  const form = KIND_FORMS[kind];
  if (!form) throw new Error(`${kind} is not drafted from Plant settings`);
  return form;
}

/** The form of a new version, prepared from the version in force (or the kind's template when none is). */
export function initialPolicyForm(kind: PlantPolicyKind, base: Body, unitId: string | null = null): PolicyForm {
  return { fields: kindForm(kind).init(base), base, unitId, notes: '' };
}

/** What the client checks before sending (the create DTO's limits); the server checks the rest. */
export function policyFormErrors(kind: PlantPolicyKind, form: PolicyForm): FormErrors {
  const found = kindForm(kind).errors(form.fields);
  return Object.fromEntries(Object.entries(found).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}

/** The create body: exactly the DTO's editable keys, then the unit and note when given. */
export function policyCreateBody(kind: PlantPolicyKind, form: PolicyForm): Record<string, unknown> {
  const notes = form.notes.trim();
  return {
    ...kindForm(kind).body(form.fields, form.base),
    ...(form.unitId ? { unitId: form.unitId } : {}),
    ...(notes ? { notes } : {}),
  };
}

/** The reject body (`PolicyVersionRejectDto`: 3–500 characters, checked by the server). */
export function policyRejectBody(reason: string): PolicyRejectBody {
  return { reason: reason.trim() };
}
