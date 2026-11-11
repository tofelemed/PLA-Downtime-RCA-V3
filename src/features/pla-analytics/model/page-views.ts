import type { PlaView } from '@/features/analysis-navigation/analysis-pages';
import { breakdownModesFor } from './money-access';
import { BREAKDOWN_MODES, trendViewsFor, type ViewMode } from './view-modes';

/** A page's row of views: the URL parameter that holds the choice and the views offered, the first being the default. */
export interface PageViews {
  param: string;
  options: readonly ViewMode[];
}

/**
 * The row of views a PLA page offers (owner D8): the Loss breakdown views the role may see (`?breakdown=`), the
 * Trends views the accounting mode allows (`?series=`); none on the other pages.
 */
export function pageViewsOf(view: PlaView, access: { canViewMoney: boolean; isDeclared: boolean }): PageViews | undefined {
  if (view === 'losses') return { param: 'breakdown', options: breakdownModesFor(BREAKDOWN_MODES, access.canViewMoney) };
  if (view === 'trends') return { param: 'series', options: trendViewsFor(access.isDeclared) };
  return undefined;
}
