import type { PlaView } from '@/features/analysis-navigation/analysis-pages';
import { breakdownModesFor } from './money-access';
import { PERIODS_PARAM } from './period-list';
import { BREAKDOWN_MODES, INSPECTION_MODES, trendViewsFor, type ViewChoice } from './view-modes';

/** A page's row of views: the URL parameter that holds the choice and the views offered, the first being the default. */
export type PageViews = ViewChoice;

/**
 * The row of views a PLA page offers (owner D8): the Loss breakdown views the role may see (`?breakdown=`), the
 * Trends views the accounting mode allows (`?series=`), the two Reconciliation inspections (`?inspection=`, page 6
 * ruling 1; a switch closes an open period list, ruling 2); none on the other pages.
 */
export function pageViewsOf(view: PlaView, access: { canViewMoney: boolean; isDeclared: boolean }): PageViews | undefined {
  if (view === 'losses') return { param: 'breakdown', options: breakdownModesFor(BREAKDOWN_MODES, access.canViewMoney) };
  if (view === 'trends') return { param: 'series', options: trendViewsFor(access.isDeclared) };
  if (view === 'reconciliation') return { param: 'inspection', options: [...INSPECTION_MODES], reset: [PERIODS_PARAM] };
  return undefined;
}
