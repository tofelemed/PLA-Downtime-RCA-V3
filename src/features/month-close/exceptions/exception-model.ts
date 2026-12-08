import type { ExceptionTarget, ExceptionType } from '@/api/v2/types/reconciliation-exceptions';
import { periodStopsHref } from '@/features/plan-dashboard/coding/period-stops-href';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';

/** Problem types in display order with their filter / column labels. */
export const EXCEPTION_TYPE_LABELS: ReadonlyArray<readonly [ExceptionType, string]> = [
  ['residual_beyond_tolerance', 'Residual beyond tolerance'],
  ['claim_exceeds_component', 'Claims exceed measurement'],
  ['bridge_required', 'Bridge decision needed'],
  ['plan_allocation_required', 'Plan allocation needed'],
  ['stale_submission', 'Stale submission'],
  ['substitute_source', 'Substitute actuals source'],
  ['uncoded_stop_time', 'Uncoded stops'],
  ['duplicate_merge_pending', 'Duplicate stops to review'],
];

export function isExceptionType(value: string): value is ExceptionType {
  return EXCEPTION_TYPE_LABELS.some(([type]) => type === value);
}

export function typeLabel(type: ExceptionType): string {
  return EXCEPTION_TYPE_LABELS.find(([value]) => value === type)?.[1] ?? type;
}

const PERIOD_SECTION_PATH: Readonly<Record<'reconciliation' | 'actuals' | 'review', string>> = {
  reconciliation: '',
  actuals: '/actuals',
  review: '/review',
};

/** The screen that fixes a row, from the server's target (a period without a plan opens `/periods/:id`); null = none (an older server's `none`). */
export function exceptionHref(target: ExceptionTarget): string | null {
  switch (target.screen) {
    case 'period':
      return `${periodPath(target.planId ? encodeURIComponent(target.planId) : null, encodeURIComponent(target.periodId))}${PERIOD_SECTION_PATH[target.section]}`;
    case 'events':
      return periodStopsHref({ unitId: target.unitId, utcStart: target.from, utcEnd: target.to }, 'uncoded');
    case 'stop_merge':
      return `/events/${encodeURIComponent(target.eventId)}?tab=related#stop-merge-${encodeURIComponent(target.reconciliationId)}`;
    case 'stop_merges':
      return '/approvals?kind=stop-merge';
    default:
      return null;
  }
}

/** What the link says: the screen it opens. */
export function exceptionLinkText(target: ExceptionTarget): string {
  if (target.screen === 'events') return 'Code stops';
  if (target.screen === 'stop_merge' || target.screen === 'stop_merges') return 'Review duplicates';
  if (target.screen === 'period' && target.section === 'actuals') return 'Open actuals';
  if (target.screen === 'period' && target.section === 'review') return 'Open review';
  return 'Open reconciliation';
}
