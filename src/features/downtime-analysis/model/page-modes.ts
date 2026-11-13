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
  causes: {
    param: 'analysis',
    label: 'Rank by',
    options: [
      { value: 'lost-production', label: 'Lost production' },
      { value: 'reasons', label: 'Downtime reasons' },
      { value: 'assets', label: 'Assets / bad actors' },
    ],
  },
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

/** The pages whose questions are views rather than a select (Causes and Trends keep their selects until pages 15–16). */
export const DOWNTIME_VIEWS: Readonly<Partial<Record<DowntimeView, DowntimeViewSpec>>> = { stops: STOPS_VIEWS };
