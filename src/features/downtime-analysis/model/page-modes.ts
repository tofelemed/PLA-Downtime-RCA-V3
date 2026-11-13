import type { DowntimeView } from '@/features/analysis-navigation/analysis-pages';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';

export interface DowntimeModeOption {
  value: string;
  label: string;
}

export interface DowntimeModeSpec {
  /** URL parameter that keeps the choice */
  param: string;
  label: string;
  options: readonly DowntimeModeOption[];
}

/** The focused analysis of each page not yet on a views row (the "what" field of the band); the first option is the default. */
export const DOWNTIME_MODES: Readonly<Partial<Record<DowntimeView, DowntimeModeSpec>>> = {
  trends: {
    param: 'comparison',
    label: 'Compare',
    options: [
      { value: 'trend', label: 'Time trend' },
      { value: 'crew', label: 'Crew comparison' },
      { value: 'calendar', label: 'Previous-period comparison' },
    ],
  },
};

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

const LOST_PRODUCTION: ViewMode = { value: 'lost-production', label: 'Lost production' };
const REASONS: ViewMode = { value: 'reasons', label: 'Downtime reasons' };
const ASSETS: ViewMode = { value: 'assets', label: 'Assets / bad actors' };

/**
 * Causes & Pareto (page 15 rulings 1, 2): the old "Rank by" options as views, `?analysis=` as before. The first view is
 * the plant's default: lost production on a computed plant (SME D14); downtime reasons on a declared one, whose stops
 * carry no lost production, so Lost production — there only the declared losses by reason — comes last.
 */
export function causesViewsFor(isDeclared: boolean): ViewMode[] {
  return isDeclared ? [REASONS, ASSETS, LOST_PRODUCTION] : [LOST_PRODUCTION, REASONS, ASSETS];
}

/** The page's row of views, or none on a page whose questions are not views (Overview, Reliability; Trends until page 16). */
export function downtimeViewsOf(view: DowntimeView, { isDeclared }: { isDeclared: boolean }): DowntimeViewSpec | undefined {
  if (view === 'stops') return STOPS_VIEWS;
  if (view !== 'causes') return undefined;
  return { param: 'analysis', label: 'Causes & Pareto views', options: causesViewsFor(isDeclared) };
}
