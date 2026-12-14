import type { ReactNode } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import type { FormStep } from '@/features/ux-kit/step-form';
import type { RcaPolicyDraft, DraftErrors } from './rca-policy-draft';
import type { RcaRulesDraft, RulesErrors } from './rca-policy-rules-draft';
import { AnalysisRuleFields, EffectivenessFields, InvestigationFields } from './rca-policy-rules-fields';
import { OverrideFields, TriggerFields, type SetDraft } from './rca-policy-trigger-fields';

/** The steps of a new version in work order; a card's Propose opens its step (`?step=`). */
export const POLICY_STEP_KEYS = ['triggers', 'critical', 'effectiveness', 'analysis', 'methods', 'review'] as const;
export type PolicyStepKey = (typeof POLICY_STEP_KEYS)[number];

/** The step a `?step=` asks for, or the first. */
export const stepIndexOf = (asked: string | null): number => Math.max(POLICY_STEP_KEYS.findIndex((key) => key === asked), 0);

/** The typed fields of each step: its Next waits for their messages. */
const DRAFT_FIELDS: Readonly<Partial<Record<PolicyStepKey, readonly (keyof RcaPolicyDraft)[]>>> = {
  triggers: ['durationMinutes', 'lostQuantityPercent', 'repeatCount', 'repeatWindowDays', 'cumulativeHours', 'cumulativeDays'],
  critical: ['criticalFactor', 'costThreshold'],
};
const RULE_FIELDS: Readonly<Partial<Record<PolicyStepKey, readonly string[]>>> = {
  effectiveness: ['minExposureHours', 'baselineLookbackDays', 'requiredReductionPercent', 'minimumCoveragePercent', 'reviewDays'],
  analysis: ['rpnThreshold', 'severityReview', 'guidelineLevels', 'minLevels'],
  methods: ['team-minor', 'team-significant', 'team-major', 'team-critical'],
};

/** The server's field names by step: a refusal sends the form back to the step that holds the refused value. */
const SERVER_FIELDS: ReadonlyArray<readonly [PolicyStepKey, RegExp]> = [
  ['critical', /^(cost|criticalAssets)/],
  ['effectiveness', /^effectiveness/],
  ['analysis', /^(fmea|fiveWhy)/],
  ['methods', /^(investigation|rootCauseEvidence)/],
  ['triggers', /^(duration|lostQuantity|repeat|cumulative|autoCreate)/],
];

/** The step of the first refused server field, else the review. */
export function stepOfRefusal(fields: readonly string[]): number {
  const step = fields.map((field) => SERVER_FIELDS.find(([, pattern]) => pattern.test(field))?.[0]).find(Boolean);
  return POLICY_STEP_KEYS.indexOf(step ?? 'review');
}

export interface PolicyStepsInput {
  draft: RcaPolicyDraft;
  rules: RcaRulesDraft;
  set: SetDraft;
  setRule: <K extends keyof RcaRulesDraft>(key: K, value: RcaRulesDraft[K]) => void;
  errors: DraftErrors;
  ruleErrors: RulesErrors;
  /** the request is complete: the review's Send waits for it */
  complete: boolean;
  /** the review: where it applies and what it changes */
  review: ReactNode;
}

function firstError(step: PolicyStepKey, { errors, ruleErrors }: PolicyStepsInput): string | null {
  const draft = DRAFT_FIELDS[step]?.map((key) => errors[key]).find(Boolean);
  const rule = RULE_FIELDS[step]?.map((key) => ruleErrors[key as keyof RulesErrors]).find(Boolean);
  return draft ?? rule ?? null;
}

/** A step's fields in two columns from 640 px, each sized to its content. */
const Part = ({ children }: { children: ReactNode }) => <FormPart>{children}</FormPart>;

/** The review: what the version holds, and why it changes (optional). */
function ReviewStep({ input }: { input: PolicyStepsInput }) {
  return (
    <div className="space-y-4">
      {input.review}
      <FormField id="rca-notes" label="Why this change (optional)">
        <Textarea id="rca-notes" maxLength={2000} className="max-w-xl" value={input.draft.notes} onChange={(e) => input.set('notes', e.target.value)} />
      </FormField>
    </div>
  );
}

/** New version (owner 14 Dec 2026): triggers → critical assets and money limit → effectiveness → FMEA and 5-Why → methods → review. */
export function policySteps(input: PolicyStepsInput): FormStep[] {
  const rules = { draft: input.rules, set: input.setRule, errors: input.ruleErrors, titled: false };
  const content: Record<PolicyStepKey, ReactNode> = {
    triggers: <Part><TriggerFields draft={input.draft} set={input.set} errors={input.errors} /></Part>,
    critical: <Part><OverrideFields draft={input.draft} set={input.set} errors={input.errors} /></Part>,
    effectiveness: <EffectivenessFields {...rules} />,
    analysis: <AnalysisRuleFields {...rules} />,
    methods: <InvestigationFields {...rules} />,
    review: <ReviewStep input={input} />,
  };
  const labels: Record<PolicyStepKey, string> = { triggers: 'Triggers', critical: 'Critical assets', effectiveness: 'Effectiveness', analysis: 'FMEA and 5-Why', methods: 'Methods', review: 'Review' };
  return POLICY_STEP_KEYS.map((key) => ({
    key,
    label: labels[key],
    content: content[key],
    blockedReason: key === 'review' ? (input.complete ? null : 'Correct the marked fields first.') : firstError(key, input),
  }));
}
