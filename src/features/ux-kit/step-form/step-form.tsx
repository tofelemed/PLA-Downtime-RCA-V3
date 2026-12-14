import type { ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { StepIndicator } from './step-indicator';
import { StepResult, type StepOutcome } from './step-result';
import type { StepsState } from './use-steps';

export interface FormStep {
  key: string;
  label: string;
  content: ReactNode;
  /** why Next (or Save on the last step) is closed; null when the step is complete */
  blockedReason?: string | null;
}

export interface StepFormProps {
  steps: readonly FormStep[];
  state: StepsState;
  submitLabel: string;
  onSubmit: () => void;
  submitting?: boolean;
  onCancel?: () => void;
  /** set after the save: replaces the steps with the result */
  outcome?: StepOutcome | null;
  testId?: string;
  /** default true: the form's own framed panel; false inside a dialog, whose body is the frame */
  framed?: boolean;
}

interface FooterProps extends Pick<StepFormProps, 'state' | 'submitLabel' | 'onSubmit' | 'onCancel'> {
  last: boolean;
  blocked: string | null;
  submitting: boolean;
  reasonId: string;
  testId: string;
}

/** Cancel at the start; the closed reason, Back and Next (Save on the last step) at the end. */
function StepFooter({ state, submitLabel, onSubmit, onCancel, last, blocked, submitting, reasonId, testId }: FooterProps) {
  const closed = blocked ? { disabled: true, 'aria-describedby': reasonId } : {};
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
      {onCancel && (
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      )}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        <DisabledReason id={reasonId} reason={blocked} />
        {state.current > 0 && (
          <Button type="button" variant="secondary" onClick={state.back} disabled={submitting}>
            Back
          </Button>
        )}
        {last ? (
          <Button type="button" onClick={onSubmit} disabled={Boolean(blocked) || submitting} aria-describedby={closed['aria-describedby']} data-testid={`${testId}-submit`}>
            {submitting ? 'Saving…' : submitLabel}
          </Button>
        ) : (
          <Button type="button" onClick={state.next} {...closed} data-testid={`${testId}-next`}>
            Next
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * A step-wise form (owner 13 Dec 2026: "step wise instead of one long form, success or failure at the end"): the
 * step indicator, one step's fields in one framed panel, Cancel at the start and Back / Next at the end, the last
 * step's primary button saving. A closed Next says why. After the save, the result takes the panel's place.
 */
export function StepForm({ steps, state, submitLabel, onSubmit, submitting = false, onCancel, outcome, testId = 'step-form', framed = true }: StepFormProps) {
  const step = steps[state.current];
  const last = state.current === steps.length - 1;
  const reasonId = `${testId}-blocked`;
  const blocked = step?.blockedReason ?? null;
  return (
    <section className={framed ? 'space-y-4 rounded-xl border border-border-subtle bg-card p-5' : 'space-y-4'} data-testid={testId}>
      {outcome ? (
        <StepResult outcome={outcome} />
      ) : (
        <>
          <StepIndicator labels={steps.map((item) => item.label)} current={state.current} reached={state.reached} onSelect={state.goTo} />
          <div data-testid={`${testId}-step-${step?.key}`}>{step?.content}</div>
          <StepFooter state={state} submitLabel={submitLabel} onSubmit={onSubmit} onCancel={onCancel} last={last} blocked={blocked} submitting={submitting} reasonId={reasonId} testId={testId} />
        </>
      )}
    </section>
  );
}
