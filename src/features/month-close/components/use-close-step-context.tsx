import type { ReactNode } from 'react';
import { useMonthCloseStep } from '@/api/v2/queries/month-close';
import type { MonthCloseStep, MonthCloseView } from '@/api/v2/types/month-close';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { closeBlockedReason, uncoveredCountOf, uncoveredSentence } from '../model/close-blockers';
import { onlySteps, primaryStepOf, stepsOf, type CloseSteps, type PrimaryStep } from '../model/close-steps';
import { monthLabelOf } from '../model/month-label';

/** What every step button of a month shares: one command, so one step runs at a time. */
export interface StepContext {
  view: MonthCloseView;
  steps: CloseSteps;
  primary: PrimaryStep;
  busy: boolean;
  signedQuantities: boolean;
  /** the month as shown, the reason "Close quantities…" waits, the days the close leaves out (Ask 1) */
  texts: { month: string; blockedWhy: string | null; leftOutSentence: string | null };
  run: (step: MonthCloseStep) => (text: string) => Promise<unknown>;
  problem: ReactNode;
}

/** The month's texts the steps name: the month as shown, when it ends (ruling 14), the days left out (ruling 27). */
function useStepTexts(view: MonthCloseView): StepContext['texts'] {
  const pref = useCalendarPreference();
  const endText = formatShortDateTime(view.prerequisites.monthEndsAt, { timeZone: view.deadlines.timezone, ...pref });
  const leftOut = uncoveredCountOf(view);
  return {
    month: monthLabelOf(view.monthKey, view.calendar, pref.digits),
    blockedWhy: closeBlockedReason(view, endText),
    leftOutSentence: leftOut > 0 ? uncoveredSentence(leftOut) : null,
  };
}

/** The signed-in user's month close steps (display only — the server decides and refuses), `only` as on the approval page. */
export function useCloseStepContext(view: MonthCloseView, only?: readonly MonthCloseStep[]): StepContext {
  const caps = useCapabilities();
  const userId = useCurrentUserId();
  const command = useMonthCloseStep();
  const texts = useStepTexts(view);
  const steps = onlySteps(stepsOf(view, caps), only);
  const signedQuantities = !caps.isSuperAdmin && userId !== null && view.signOffs.quantitiesClosedBy?.id === userId;
  return {
    view,
    steps,
    primary: primaryStepOf(view, steps, signedQuantities),
    busy: command.isPending,
    signedQuantities,
    texts,
    run: (step) => (text) => command.submit({ month: view.monthKey, step, text }),
    problem: command.error ? <FriendlyErrorAlert error={command.error} /> : null,
  };
}
