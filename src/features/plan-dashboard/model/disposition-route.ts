import type { LotDispositionView } from '@/api/v2/types/periods';
import { SUPERSEDES_PARAM } from './disposition-form';
import { periodPath } from './period-navigation';

/** Where the disposition form returns: the period's Actuals & quality tab and the period page's query. */
export interface DispositionReturn {
  path: string;
  /** the period page's query without `?` (the corrected disposition dropped); empty when there is none */
  query: string;
}

/** The way back to Actuals & quality, the period page's query kept and `supersedes` dropped. */
export function dispositionReturn(planId: string | null, periodId: string, search: string): DispositionReturn {
  const params = new URLSearchParams(search);
  params.delete(SUPERSEDES_PARAM);
  return { path: periodPath(planId, periodId, 'actuals'), query: params.toString() };
}

export function returnPath({ path, query }: DispositionReturn): string {
  return query ? `${path}?${query}` : path;
}

/**
 * Back to Actuals & quality at the saved row (page 12 ruling 14) when its production interval overlaps the period's
 * window — half-open, so touching ends do not — else to the list: the period page lists only the rows it overlaps.
 * Compares two instants; no figure.
 */
export function savedRowHref(ret: DispositionReturn, saved: Pick<LotDispositionView, 'id' | 'productionStart' | 'productionEnd'>, period: { utcStart: string; utcEnd: string }): string {
  const overlaps = Date.parse(saved.productionStart) < Date.parse(period.utcEnd) && Date.parse(saved.productionEnd) > Date.parse(period.utcStart);
  return overlaps ? `${returnPath(ret)}#disposition-${saved.id}` : returnPath(ret);
}
