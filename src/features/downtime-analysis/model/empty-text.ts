import { NO_CALCULATED_PERIOD } from './kpi-display';

/**
 * A downtime card's empty text (page 15 ruling 18, design system §13.2 rule 12): with no period of the window calculated
 * the card says so, since an empty ranking would read as a healthy scope; otherwise the card's own text, or — for a card
 * without one (Reliability, page 17 ruling 15) — undefined, so the shared empty state stays. Shared by the Causes cards,
 * the Overview trend and Reliability.
 */
export function noPeriodText(response: { coverage: { ratio: number } } | undefined, own: string): string;
export function noPeriodText(response: { coverage: { ratio: number } } | undefined, own: string | undefined): string | undefined;
export function noPeriodText(response: { coverage: { ratio: number } } | undefined, own: string | undefined): string | undefined {
  return response?.coverage.ratio === 0 ? NO_CALCULATED_PERIOD : own;
}
