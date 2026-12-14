import { useState } from 'react';
import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { describeError } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import type { EventCaseFacts } from '../model/event-case-prefill';
import type { StartRcaContext } from '../model/start-rca';
import type { EvidenceCardProps } from './evidence-card';
import { refusedOutcome, savedOutcome, type StartExit } from './start-outcome';
import { FindStep, LinkNoteStep, ProblemStep } from './start-step-problem';
import { ReviewStep } from './start-step-review';
import { ScopeStep } from './start-step-scope';
import { StartingPointStep } from './start-step-starting-point';
import { useLeaveTarget } from './use-leave-target';
import { TITLE_REQUIRED_REASON } from './use-new-case-guard';
import { useStartForm, type StartFormState, type StartMode } from './use-start-form';
import { useStartSubmit, type StartDone, type StartSubmitInput } from './use-start-submit';

const CHOOSE_REASON = 'Choose the investigation to link to.';

/** The step of a refused body field (`create.` prefix of the event link stripped); any other field is on Scope. */
const STEP_OF_FIELD: Readonly<Record<string, string>> = { title: 'problem', description: 'problem', rcaId: 'find', reason: 'note' };

/** The investigated event of an event start: its id, evidence package query and display facts. */
export interface StartEvent {
  id: string;
  evidence: EvidenceCardProps['evidence'];
  facts: EventCaseFacts | null;
}

export interface StartInvestigationProps {
  start: StartRcaContext;
  /** null on a standalone start */
  event: StartEvent | null;
  initialMode: StartMode;
  exit: StartExit;
}

/** Why the save waits: no title for a new investigation, no investigation chosen for an existing one. */
function notReady(state: StartFormState, fromEvent: boolean): string | null {
  if (fromEvent && state.mode === 'existing') return state.selected ? null : CHOOSE_REASON;
  return state.form.title.trim() ? null : TITLE_REQUIRED_REASON;
}

/** The steps (owner P03 D10): event — Starting point · Problem · Scope · Review, or Starting point · Find · Link note · Review; standalone — Problem · Scope · Review. */
function useStartSteps(props: StartInvestigationProps, state: StartFormState): FormStep[] {
  const { event, start } = props;
  const blocked = notReady(state, event !== null);
  const evidence: EventEvidencePackageView | undefined = event?.evidence.data;
  const review: FormStep = {
    key: 'review',
    label: 'Review',
    content: <ReviewStep state={state} event={event ? { facts: event.facts, unitId: evidence?.event.unitId ?? null } : null} withLossLine={Boolean(start.lossLineId)} />,
    blockedReason: blocked,
  };
  const problem: FormStep = { key: 'problem', label: 'Problem', content: <ProblemStep state={state} withLinkNote={event !== null} />, blockedReason: blocked };
  const scope: FormStep = { key: 'scope', label: 'Scope', content: <ScopeStep state={state} unitLocked={event !== null} /> };
  if (!event) return [problem, scope, review];
  const first: FormStep = { key: 'start', label: 'Starting point', content: <StartingPointStep eventId={event.id} evidence={event.evidence} facts={event.facts} state={state} /> };
  if (state.mode === 'new') return [first, problem, scope, review];
  const find: FormStep = { key: 'find', label: 'Find', content: <FindStep state={state} evidence={evidence} />, blockedReason: blocked };
  return [first, find, { key: 'note', label: 'Link note', content: <LinkNoteStep state={state} /> }, review];
}

/** The step that holds a refused field (the server's field path), else Review's previous step. */
function refusedStep(error: unknown, steps: readonly FormStep[]): number {
  const field = describeError(error).fieldMessages[0]?.field.replace(/^create\./, '') ?? null;
  const index = field ? steps.findIndex((step) => step.key === (STEP_OF_FIELD[field] ?? 'scope')) : -1;
  return index >= 0 ? index : Math.max(steps.length - 2, 0);
}

/** What the save needs: the event (none on a standalone start), its evidence package and the loss line to link after. */
const submitInputOf = ({ event, start }: StartInvestigationProps): StartSubmitInput => ({
  eventId: event?.id ?? null,
  evidence: event?.evidence.data,
  lossLineId: start.lossLineId ?? null,
});

/** The saved result, else the refusal once shown, else none (the steps stay). */
function outcomeOf(done: StartDone | null, refusal: unknown, exit: StartExit, back: () => void): StepOutcome | null {
  if (done) return savedOutcome(done, exit);
  return refusal ? refusedOutcome(refusal, back) : null;
}

function submitLabel(props: StartInvestigationProps, mode: StartMode): string {
  if (!props.event) return props.start.lossLineId ? 'Create investigation and link the loss line' : 'Create investigation';
  return mode === 'existing' ? 'Link to investigation' : 'Create investigation and link';
}

/**
 * Start investigation as a step form (owner P03 D10, D4, D11): the same requests, payloads, unsaved-changes guard and
 * loss-line follow-up as the former one-card form, with the result in place of the steps — "Investigation opened" with
 * Open investigation and the way back, or the server's refusal with Back to the refused step.
 */
export function StartInvestigation(props: StartInvestigationProps) {
  const { event, start, initialMode, exit } = props;
  const state = useStartForm(start, event?.facts ?? null, initialMode);
  const save = useStartSubmit(submitInputOf(props));
  const steps = useStartSteps(props, state);
  const flow = useSteps(steps.length);
  const [refusalShown, setRefusalShown] = useState(false);
  const leave = useLeaveTarget(exit.to, state.dirty && !save.pending && save.done === null);
  const back = () => {
    setRefusalShown(false);
    flow.goTo(refusedStep(save.refusal, steps));
    save.clearRefusal();
  };
  const outcome = outcomeOf(save.done, refusalShown ? save.refusal : null, exit, back);
  const submit = () => void save.submit(state).then(() => setRefusalShown(true));
  return (
    <StepForm
      steps={steps}
      state={flow}
      submitLabel={submitLabel(props, state.mode)}
      onSubmit={submit}
      submitting={save.pending}
      onCancel={() => void leave()}
      outcome={outcome}
      testId="start-steps"
    />
  );
}
