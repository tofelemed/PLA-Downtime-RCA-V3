import { RCA_PRIORITIES } from '@/api/v2/types/rca';
import { RCA_ACTION_STATUS_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { ACTION_STATUSES, ANY, type ActionQueueFilters } from './action-queue-filters';
import { ALL, type CaseListFilters } from './case-filters';
import { FILTER_STATUSES, statusLabel } from './rca-labels';

/**
 * The words of the RCA list bands (page 18 rulings 3–5): each select's options, and what a band is set to in those same
 * words, which the phone button reads. The selects and the summaries read these, so the two never drift.
 */
export const CASE_STATUS_VALUES: readonly string[] = [ALL, ...FILTER_STATUSES];
export const CASE_PRIORITY_VALUES: readonly string[] = [ALL, ...RCA_PRIORITIES];
export const CASE_DUE_VALUES: readonly string[] = [ALL, 'overdue', 'on-time'];
export const CASE_OPEN_VALUES: readonly string[] = [ALL, 'true', 'false'];
export const ACTION_STATUS_VALUES: readonly string[] = [ANY, ...ACTION_STATUSES];

const DUE_WORDS: Readonly<Record<string, string>> = { [ALL]: 'Any target date', overdue: 'Overdue', 'on-time': 'Not overdue' };
const OPEN_WORDS: Readonly<Record<string, string>> = { [ALL]: 'Open and closed', true: 'Open only', false: 'Closed only' };

export const caseStatusWord = (value: string) => (value === ALL ? 'All statuses' : statusLabel(value));
export const casePriorityWord = (value: string) => (value === ALL ? 'All priorities' : value);
export const caseDueWord = (value: string) => DUE_WORDS[value] ?? value;
export const caseOpenWord = (value: string) => OPEN_WORDS[value] ?? value;
export const actionStatusWord = (value: string) => (value === ANY ? 'All statuses' : (RCA_ACTION_STATUS_LABELS[value] ?? value));

/** "All units" or the unit's name (Actions and Recommended). */
export function unitSummary(unitId: string, unitName: (id: string | null) => string): string {
  return unitId === ANY ? 'All units' : unitName(unitId);
}

/** The cause filter's words in the band summary: its code once read (the chip beside the selects names it in full). */
export function causeSummaryText(cause: { code: string } | undefined, failed: boolean): string {
  if (cause) return `Cause: ${cause.code}`;
  return failed ? 'Cause: a cause code of the library' : 'Cause: …';
}

/** "All statuses · All priorities · Any target date · Open and closed", then the cause when the list is filtered by one. */
export function caseFilterSummary(filters: CaseListFilters, causeText?: string): string {
  const words = [caseStatusWord(filters.status), casePriorityWord(filters.priority), caseDueWord(filters.due), caseOpenWord(filters.open)];
  if (filters.causeCodeId && causeText) words.push(causeText);
  return words.join(' · ');
}

/** "Mine · All units · All statuses", plus "Overdue" when ticked. */
export function actionFilterSummary(filters: ActionQueueFilters, unitName: (id: string | null) => string): string {
  const words = [
    filters.mine ? 'Mine' : null,
    unitSummary(filters.unitId, unitName),
    actionStatusWord(filters.status),
    filters.overdue ? 'Overdue' : null,
    filters.effectivenessPending ? 'Effectiveness pending' : null,
  ];
  return words.filter((word): word is string => word !== null).join(' · ');
}
