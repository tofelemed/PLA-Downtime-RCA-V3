import type { DowntimeView } from '@/features/analysis-navigation/analysis-pages';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';

/** A page's distinct questions as a row of views under the tab row: the URL parameter, the row's name and the views. */
export interface DowntimeViewSpec {
  param: string;
  /** the row's accessible name */
  label: string;
  /** the first is the default and is left out of the URL */
  options: readonly ViewMode[];
}

/** Stops & timeline (page 14 rulings 1, 2): the stop records and the stop timeline, `?presentation=` as before. */
export const STOPS_VIEWS: DowntimeViewSpec = {
  param: 'presentation',
  label: 'Stops & timeline views',
  options: [
    { value: 'list', label: 'Stop records' },
    { value: 'timeline', label: 'Stop timeline' },
  ],
};

/**
 * Trends & comparisons (page 16 ruling 1): the old "Compare" options as views, `?comparison=` as before, Time trend the
 * default. With it no Downtime page keeps a mode select in its band (ruling 3).
 */
export const TRENDS_VIEWS: DowntimeViewSpec = {
  param: 'comparison',
  label: 'Trends & comparisons views',
  options: [
    { value: 'trend', label: 'Time trend' },
    { value: 'crew', label: 'Crew comparison' },
    { value: 'calendar', label: 'Previous-period comparison' },
  ],
};

const LOST_PRODUCTION: ViewMode = { value: 'lost-production', label: 'Lost production' };
const REASONS: ViewMode = { value: 'reasons', label: 'Downtime reasons' };
const ASSETS: ViewMode = { value: 'assets', label: 'Assets' };

/**
 * Causes & Pareto (page 15 rulings 1, 2): the old "Rank by" options as views, `?analysis=` as before. "Assets", not "bad
 * actors": that name is Asset reliability › Bad actors' alone (page 21 Ask S2). The first view is
 * the plant's default: lost production on a computed plant (SME D14); downtime reasons on a declared one, whose stops
 * carry no lost production, so Lost production — there only the declared losses by reason — comes last.
 */
export function causesViewsFor(isDeclared: boolean): ViewMode[] {
  return isDeclared ? [REASONS, ASSETS, LOST_PRODUCTION] : [LOST_PRODUCTION, REASONS, ASSETS];
}

/** The page's row of views, or none on a page whose questions are not views (Overview, Reliability). */
export function downtimeViewsOf(view: DowntimeView, { isDeclared }: { isDeclared: boolean }): DowntimeViewSpec | undefined {
  if (view === 'stops') return STOPS_VIEWS;
  if (view === 'trends') return TRENDS_VIEWS;
  if (view !== 'causes') return undefined;
  return { param: 'analysis', label: 'Causes & Pareto views', options: causesViewsFor(isDeclared) };
}
