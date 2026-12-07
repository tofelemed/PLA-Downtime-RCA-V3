import { type Body, booleanAt, numberAt, objectAt, oneOfAt, percentOf, shareOf } from './policy-body';
import { type FieldValues, type KindForm, nonNegativeProblem, numberIn, optionalNumberIn, percentProblem, textIn } from './policy-form-fields';

export const TOLERANCE_MODES = ['zero', 'percent', 'absolute'] as const;
export const GATE_MODES = ['warn', 'block'] as const;
export const OVER_LIMIT_CHOICES = ['second_review', 'refuse'] as const;
export const DERATE_COMPONENTS = ['performance', 'availability'] as const;
export const OVERLAP_ALLOCATIONS = ['first_out', 'equal_share'] as const;

/**
 * What the engine reads for a tolerance version written before an option existed (backend
 * `reconciliation-options.ts`: `SUBMIT_GATE_DEFAULT`, `DAY_GATE_DEFAULT`, `BRIDGE_LIMITS_DEFAULT`); shown and drafted as
 * such, so the draft states every option explicitly.
 */
export const GATE_WHEN_ABSENT = { submitGate: { mode: 'warn', codedRatioTarget: 0.95 }, dayGate: { mode: 'warn', codedRatioTarget: 0.99 } } as const;

export interface GateView {
  mode: (typeof GATE_MODES)[number];
  codedRatioTarget: number;
}

export function gateAt(body: Body, key: keyof typeof GATE_WHEN_ABSENT): GateView {
  const raw = objectAt(body, key);
  const absent = GATE_WHEN_ABSENT[key];
  return { mode: oneOfAt(raw, 'mode', GATE_MODES, absent.mode), codedRatioTarget: numberAt(raw, 'codedRatioTarget') ?? absent.codedRatioTarget };
}

export interface BridgeLimitsView {
  absolute: number | null;
  relative: number | null;
  overLimit: (typeof OVER_LIMIT_CHOICES)[number];
}

export function bridgeLimitsAt(body: Body): BridgeLimitsView {
  const raw = objectAt(body, 'bridgeLimits');
  return { absolute: numberAt(raw, 'absolute'), relative: numberAt(raw, 'relative'), overLimit: oneOfAt(raw, 'overLimit', OVER_LIMIT_CHOICES, 'second_review') };
}

const text = (value: number | null) => (value === null ? '' : String(value));
const percentText = (share: number | null) => (share === null ? '' : String(percentOf(share)));
const optionalShare = (percent: number | null) => (percent === null ? null : shareOf(percent));
const optionalPercentProblem = (value: number | null) => (value === null ? null : percentProblem(value));

function toleranceInit(base: Body): FieldValues {
  const submit = gateAt(base, 'submitGate');
  const day = gateAt(base, 'dayGate');
  const limits = bridgeLimitsAt(base);
  return {
    mode: oneOfAt(base, 'mode', TOLERANCE_MODES, 'zero'),
    value: text(numberAt(base, 'value')),
    allowUnaccountedClassification: booleanAt(base, 'allowUnaccountedClassification', false),
    unaccountedTargetPercent: percentText(numberAt(base, 'unaccountedTargetOfShortfall')),
    submitGateMode: submit.mode,
    submitGatePercent: String(percentOf(submit.codedRatioTarget)),
    dayGateMode: day.mode,
    dayGatePercent: String(percentOf(day.codedRatioTarget)),
    bridgeAbsolute: text(limits.absolute),
    bridgeRelativePercent: percentText(limits.relative),
    bridgeOverLimit: limits.overLimit,
  };
}

function toleranceBody(fields: FieldValues, base: Body): Record<string, unknown> {
  const mode = textIn(fields, 'mode');
  return {
    mode,
    // `zero` ignores the value; it is sent as 0 so the stored body says so
    value: mode === 'zero' ? 0 : numberIn(fields, 'value'),
    // comparison precision, never a tolerance: carried over from the version in force
    epsilon: numberAt(base, 'epsilon'),
    allowUnaccountedClassification: fields.allowUnaccountedClassification === true,
    unaccountedTargetOfShortfall: optionalShare(optionalNumberIn(fields, 'unaccountedTargetPercent')),
    submitGate: { mode: textIn(fields, 'submitGateMode'), codedRatioTarget: shareOf(numberIn(fields, 'submitGatePercent')) },
    dayGate: { mode: textIn(fields, 'dayGateMode'), codedRatioTarget: shareOf(numberIn(fields, 'dayGatePercent')) },
    bridgeLimits: {
      absolute: optionalNumberIn(fields, 'bridgeAbsolute'),
      relative: optionalShare(optionalNumberIn(fields, 'bridgeRelativePercent')),
      overLimit: textIn(fields, 'bridgeOverLimit'),
    },
  };
}

function toleranceErrors(fields: FieldValues) {
  const absolute = optionalNumberIn(fields, 'bridgeAbsolute');
  return {
    value: textIn(fields, 'mode') === 'zero' ? null : nonNegativeProblem(numberIn(fields, 'value')),
    unaccountedTargetPercent: optionalPercentProblem(optionalNumberIn(fields, 'unaccountedTargetPercent')),
    submitGatePercent: percentProblem(numberIn(fields, 'submitGatePercent')),
    dayGatePercent: percentProblem(numberIn(fields, 'dayGatePercent')),
    bridgeAbsolute: absolute === null ? null : nonNegativeProblem(absolute),
    bridgeRelativePercent: optionalPercentProblem(optionalNumberIn(fields, 'bridgeRelativePercent')),
  };
}

export const TOLERANCE_FORM: KindForm = { init: toleranceInit, body: toleranceBody, errors: toleranceErrors };

/** The OEE core: three choices; micro-stops, stop events, transition allowance and the ledger view keep their own pages. */
export const OEE_CORE_FORM: KindForm = {
  init: (base) => ({
    plannedStopsInsideScheduleReduceAvailability: booleanAt(base, 'plannedStopsInsideScheduleReduceAvailability', true),
    derateComponent: oneOfAt(base, 'derateComponent', DERATE_COMPONENTS, 'performance'),
    overlapAllocation: oneOfAt(base, 'overlapAllocation', OVERLAP_ALLOCATIONS, 'first_out'),
  }),
  body: (fields) => ({
    plannedStopsInsideScheduleReduceAvailability: fields.plannedStopsInsideScheduleReduceAvailability === true,
    derateComponent: textIn(fields, 'derateComponent'),
    overlapAllocation: textIn(fields, 'overlapAllocation'),
  }),
  errors: () => ({}),
};
