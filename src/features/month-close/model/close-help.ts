import type { MonthCloseView } from '@/api/v2/types/month-close';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { roleListLabel } from '@/features/ux-kit/labels';
import { weekendText } from './close-labels';

/**
 * The "?" of the month close's Overview cards (owner decision 1, 13 Dec 2026): the rule or formula only, a line or two,
 * no documentation.
 */
export const EYEBROW = 'Month close';

export const helpOf = (title: string, sections: readonly HelpSection[]): CardHelpContent => ({ eyebrow: EYEBROW, title, sections });

export function closeStepsHelp(): CardHelpContent {
  return helpOf('About close steps', [
    { heading: 'Order', lines: ['Quantities closed (manager approver) → Materiality (when required) → Finance sign-off → Locked (finance approver)'] },
    { heading: 'Rule', text: 'Whoever closed the quantities does not sign off finance; SuperAdmin may sign both. Reopen clears every sign-off; a locked month is never reopened.' },
  ]);
}

export function prerequisitesHelp(): CardHelpContent {
  return helpOf('About prerequisites', [
    { heading: 'Formula', lines: ['Missing periods = 0', 'Periods not approved = 0', 'Days not certified = 0 (if the policy requires it)', 'Open proposals = 0 (if the policy blocks on them)', 'Month ended'] },
    { heading: 'Rule', text: 'An ended day with no approved plan or declared target is not part of the close; a missing OT target holds its period’s approval, and so the close.' },
  ]);
}

export function deadlinesHelp(view: Pick<MonthCloseView, 'policy'>): CardHelpContent {
  const { policy } = view;
  return helpOf('About deadlines', [
    { heading: 'Rule', text: `Quantities by working day ${policy.quantitiesCloseWorkingDay}, finance sign-off by working day ${policy.financeSignOffWorkingDay} after the month ends. Working days skip ${weekendText(policy.weekendDays)} and the plant’s holidays.` },
  ]);
}

export function materialityHelp(view: Pick<MonthCloseView, 'policy'>): CardHelpContent {
  return helpOf('About materiality', [
    { heading: 'Formula', lines: ['Σ |adjustment lines| per unit of measure ≥ threshold → review required'] },
    { heading: 'Rule', text: `Adjustment lines are bridge, classified as unaccounted and tolerance adjustment. Reviewer: ${roleListLabel(view.policy.materialityReviewerRoles)}, never the person who closed the quantities.` },
  ]);
}
