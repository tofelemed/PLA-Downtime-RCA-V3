import type { To } from 'react-router-dom';
import { COVER_PHRASE } from '@/features/month-close/model/close-blockers';
import { scopeToParams, type AnalyticsScope } from './analytics-scope';
import type { CardNotice } from './card-notice';

type Count = (value: number) => string;

/** The KPI cards' hover lines (owner P01: label, icon and value on the card; the meaning here). */
export const RECONCILIATION_KPI_CAPTIONS = {
  unaccounted: 'Shortfall no cause explains yet; negative is over-accounted. From the accounting statement of the same units and window. Opens it per day.',
  unaccountedMissing: 'Not available: no complete period in this window, or units of different measures.',
  periods: 'Periods an approved plan or declared target covers; every count on this page is of these. No list of its own: open a state below.',
  approved: 'Periods whose current revision is approved.',
  overdue: 'Periods not submitted or not approved within the reconciliation SLA. Opens the overdue list.',
  waiting: 'Periods held up while their data is missing; the SLA clock stops. No list of its own.',
} as const;

/** The quality view's hover lines; every card opens each period's Actuals & quality. */
export const QUALITY_KPI_CAPTIONS = {
  periods: 'Periods of the window. Opens each period’s Actuals & quality.',
  withoutActuals: 'Periods with no shown calculation, or one without an actuals result. Opens each period’s Actuals & quality.',
  slices: 'Product parts of the shown calculations: a period is cut at each product change.',
  lowest: 'The lowest share of any product part’s time backed by measured data; “—” when none has a share.',
} as const;

/** Trends › Unaccounted over time with the same scope: the per-day rows behind the statement's Unaccounted loss. */
export function unaccountedTrendLink(scope: AnalyticsScope): To {
  const params = scopeToParams(scope);
  params.delete('tab');
  params.set('series', 'residual');
  return { pathname: '/pla-analytics/trends', search: `?${params.toString()}` };
}

/** The current address with the overdue card in view (`#overdue`, the card's anchor). */
export function overdueAnchor(search: string): To {
  return { search, hash: '#overdue' };
}

/** "12 periods without an approved plan or declared target are not counted" (owner D22), or nothing. */
export function uncoveredNotice(count: number | undefined, number: Count): CardNotice | null {
  if (!count) return null;
  const text = count === 1 ? `${number(1)} period without ${COVER_PHRASE} is not counted` : `${number(count)} periods without ${COVER_PHRASE} are not counted`;
  return { text, testId: 'reconciliation-uncovered' };
}

/** "3 periods escalated after repeated rejections", or nothing. */
export function escalatedNotice(count: number, number: Count): CardNotice | null {
  if (count === 0) return null;
  const text = count === 1 ? `${number(1)} period escalated after repeated rejections` : `${number(count)} periods escalated after repeated rejections`;
  return { text, testId: 'reconciliation-escalated' };
}
