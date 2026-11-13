import { NO_CALCULATED_PERIOD } from './kpi-display';

/**
 * A downtime card's empty text (page 15 ruling 18, design system §13.2 rule 12): with no period of the window calculated
 * the card says so, since an empty ranking would read as a healthy scope; otherwise the card's own text. Shared by the
 * Causes cards and the Overview trend.
 */
export function noPeriodText(response: { coverage: { ratio: number } } | undefined, own: string): string {
  return response?.coverage.ratio === 0 ? NO_CALCULATED_PERIOD : own;
}
