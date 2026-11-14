import type { MonthCloseView } from '@/api/v2/types/month-close';
import { displayCount, plural } from '@/features/ux-kit/format/plural';

/** Why the quantities cannot be closed, from the server's counts and policy only (QA re-test N1). */
export type CloseBlocker = 'not-started' | 'missing-periods' | 'pending-periods' | 'uncertified-days' | 'open-proposals' | 'not-ended';

/** The blockers in the order a user resolves them; empty when the quantities may be closed. */
export function closeBlockersOf(view: MonthCloseView): CloseBlocker[] {
  const { prerequisites: p, policy } = view;
  if (p.monthStarted === false) return ['not-started'];
  const blockers: CloseBlocker[] = [];
  if (p.missingPeriodCount > 0) blockers.push('missing-periods');
  if (p.pendingCount > 0) blockers.push('pending-periods');
  if (policy.requireCertifiedDays && p.certifiedDays < p.days) blockers.push('uncertified-days');
  if (policy.blockOnOpenProposals && p.openProposalCount > 0) blockers.push('open-proposals');
  if (!p.monthEnded) blockers.push('not-ended');
  return blockers;
}

/** The headline above the counts: names the real state, never "need attention" when only time is missing. */
export function closeHeadline(view: MonthCloseView): string {
  if (view.state === 'locked') return 'Month locked.';
  const blockers = closeBlockersOf(view);
  if (blockers[0] === 'not-started') return 'This month has not started yet.';
  if (blockers.length === 0) return 'Prerequisites met.';
  if (blockers.length === 1 && blockers[0] === 'not-ended') return 'Prerequisites met — waiting for the month to end.';
  return 'Prerequisites need attention.';
}

/**
 * Why "Close quantities…" is disabled; null when it is not. When only the month end is missing the reason names it
 * (`timeText`, the plant-time instant in the short form, page 37 ruling 14).
 */
export function closeBlockedReason(view: MonthCloseView, timeText?: string): string | null {
  const blockers = closeBlockersOf(view);
  if (blockers.length === 0) return null;
  if (blockers[0] === 'not-started') return 'This month has not started yet.';
  if (blockers.length === 1 && blockers[0] === 'not-ended') return timeText ? `The month ends ${timeText}.` : 'Month not ended yet.';
  return 'Resolve the blocking prerequisites shown above before closing the quantities.';
}

/** The month's production days no approved plan or declared target covers (absent from older servers = none). */
export const uncoveredCountOf = (view: MonthCloseView): number => view.prerequisites.uncoveredDayCount ?? 0;

/**
 * The one phrase for what the close leaves out (UI review 37.1, owner D21): a period counts when an approved plan or, on
 * a declared unit, a declared target covers it. "Declared target" is the plans pages' word.
 */
export const COVER_PHRASE = 'an approved plan or declared target';

/** The Periods tile's caption: "x of y approved", or why no period is counted (ruling 27). */
export function periodsCaption(view: MonthCloseView): string {
  const p = view.prerequisites;
  if (p.periods > 0) return `${displayCount(p.approved)} of ${displayCount(p.periods)} approved`;
  return uncoveredCountOf(view) > 0 ? `No period has ${COVER_PHRASE}` : '';
}

/** The Days tile's caption (today's words). The count itself (days − certified days) is the one browser subtraction, flagged. */
export function daysCaption(view: MonthCloseView): string {
  const { prerequisites: p, policy } = view;
  if (!policy.requireCertifiedDays) return 'Certification does not block close under this policy';
  return p.days > 0 ? `${displayCount(p.certifiedDays)} of ${displayCount(p.days)} certified` : '';
}

/** The Proposals tile's caption (today's words). */
export function proposalsCaption(view: MonthCloseView): string {
  return view.state !== 'locked' && !view.policy.blockOnOpenProposals ? 'Open proposals do not block close under this policy' : '';
}

/** The sentence the Close quantities and Lock confirmations add (Ask 1, ruling 27). */
export function uncoveredSentence(count: number): string {
  return `${plural(count, 'production day has', 'production days have')} no approved plan or declared target and ${count === 1 ? 'is' : 'are'} not part of this close.`;
}

/**
 * The empty line of the Periods or Days list (ruling 27): with days left out, why the list is empty; otherwise today's
 * words.
 */
export function emptyListLine(view: MonthCloseView, list: 'periods' | 'days'): string {
  const p = view.prerequisites;
  const leftOut = uncoveredCountOf(view) > 0;
  if (list === 'periods') {
    if (!leftOut) return 'Every period of the month is approved.';
    return p.periods === 0 ? `No period of this month has ${COVER_PHRASE}, so none is counted here.` : `Every period with ${COVER_PHRASE} is approved.`;
  }
  if (!leftOut) return 'Every production day is certified.';
  return p.days === 0 ? `No production day of this month has ${COVER_PHRASE}, so none is counted here.` : `Every production day with ${COVER_PHRASE} is certified.`;
}
