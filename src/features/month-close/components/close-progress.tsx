import type { MonthCloseView } from '@/api/v2/types/month-close';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { MONTH_CLOSE_STATE_TONES } from '@/features/ux-kit/labels/status-tones';
import { Section } from '@/features/ux-kit/page-layout/section';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { CLOSE_STATE_LABELS } from '../model/close-labels';
import { closeStepsHelp } from '../model/close-help';
import { progressOf, type ProgressKey, type ProgressStatus, type ProgressStep } from '../model/close-progress';
import { SodNote } from './close-actions';
import { StepButton } from './close-step-buttons';
import { useCloseStepContext, type StepContext } from './use-close-step-context';

/** The line above each node: the colour of how far the month has come. */
const LINE_CLASS: Readonly<Record<ProgressStatus, string>> = {
  done: 'border-success',
  current: 'border-primary',
  pending: 'border-border',
  'not-required': 'border-border',
};

const SIGN_OFF_TEST_IDS: Readonly<Partial<Record<ProgressKey, string>>> = {
  quantities: 'signoff-quantities',
  materiality: 'signoff-materiality',
  finance: 'signoff-finance',
  lock: 'signoff-locked',
};

/** The month's state as tone, glyph and word, from the shared tone map. */
function StateBadge({ view }: { view: MonthCloseView }) {
  const tone = toneOf(MONTH_CLOSE_STATE_TONES, view.state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="close-state" data-state={view.state}>
      {CLOSE_STATE_LABELS[view.state]}
    </StatusBadge>
  );
}

/** "Reza · 24 Nov 10:12" once signed; the role that signs while the step is still to come. */
function StepMeta({ step, timezone }: { step: ProgressStep; timezone: string }) {
  const pref = useCalendarPreference();
  const testId = SIGN_OFF_TEST_IDS[step.key];
  if (step.signed) {
    const at = formatShortDateTime(step.signed.at, { timeZone: timezone, ...pref });
    return <p className="text-xs text-muted-foreground" data-testid={testId} data-signed="true">{resolvedActorText(step.signed.who.id, step.signed.who.name)} · {at}</p>;
  }
  if (!step.role || step.status === 'not-required') return null;
  return <p className="text-xs text-muted-foreground" data-testid={testId} data-signed="false">{step.role}</p>;
}

function StepNode({ step, index, ctx }: { step: ProgressStep; index: number; ctx: StepContext }) {
  const headline = step.key === 'prerequisites' ? 'close-headline' : undefined;
  return (
    <li className={cn('min-w-0 space-y-1.5 border-t-2 pt-2', LINE_CLASS[step.status])} data-testid={`close-step-${step.key}`} data-status={step.status} aria-current={step.status === 'current' ? 'step' : undefined}>
      <p className="text-[13px] font-semibold">
        <span className="me-1.5 tabular-nums text-muted-foreground">{index + 1}</span>
        {step.label}
      </p>
      <StatusBadge tone={step.badge.tone} icon={toneIcon(step.badge.tone)} data-testid={headline}>
        {step.badge.text}
      </StatusBadge>
      <StepMeta step={step} timezone={ctx.view.deadlines.timezone} />
      {step.command && <StepButton ctx={ctx} step={step.command} />}
      {step.command === 'signOff' && <SodNote ctx={ctx} />}
    </li>
  );
}

/**
 * "Close steps" (owner decision 1, 13 Dec 2026): the month close as a progress line of its five steps, each with its
 * state badge, who signed it or who signs it, and the step's own action for a user who may take it (disabled with the
 * reason until it is reachable). Reopen sits at the right of the head. Every rule is the server's.
 */
export function CloseProgress({ view }: { view: MonthCloseView }) {
  const ctx = useCloseStepContext(view);
  return (
    <Section framed title="Close steps" titleAside={<StateBadge view={view} />} help={closeStepsHelp()} actions={<StepButton ctx={ctx} step="reopen" />} attributes={{ 'data-testid': 'close-sign-offs' }}>
      <div id="close-actions" className="scroll-mt-24 space-y-3" data-testid="close-actions">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Close steps">
          {progressOf(view).map((step, index) => (
            <StepNode key={step.key} step={step} index={index} ctx={ctx} />
          ))}
        </ol>
        {ctx.problem}
      </div>
    </Section>
  );
}
