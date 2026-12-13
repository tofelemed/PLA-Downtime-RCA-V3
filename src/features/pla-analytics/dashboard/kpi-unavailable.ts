import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { reasonText } from '@/features/downtime-analysis/model/kpi-display';

/** Owner decision 2026-10-19 ("Periods with no approved plan"), said of the window's periods. */
export const NO_PLAN_PERIODS_TEXT = 'No approved plan covers these periods';

/**
 * Why a KPI tile has no value, as a short sentence ("No scheduled time"), or null when it has one. A tile
 * shows "—" in its value slot and this as a one-line caption, never the reason at headline size.
 */
export function unavailableReason(view: KpiAggregateView | undefined): string | null {
  if (!view) return 'No calculated periods';
  if (view.value !== null) return null;
  // QA_SHELL #20: a calculated period without product slices has no approved plan resolved for it, so the
  // banner's "n % of periods calculated" and the tile agree in the shared no-plan wording (owner 19 Oct)
  if (view.reason === 'no_slices') return NO_PLAN_PERIODS_TEXT;
  const text = reasonText(view.reason) ?? 'no data';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The one reason every tile of a group shares (said once for the group), or null when they differ or any has a value. */
export function sharedUnavailableReason(views: ReadonlyArray<KpiAggregateView | undefined>): string | null {
  if (views.length < 2) return null;
  const reasons = views.map(unavailableReason);
  const first = reasons[0];
  return first !== null && reasons.every((reason) => reason === first) ? first : null;
}

/** The reason of a tile whose periods are calculated drafts left out by approved only (UI review 39.3, server code). */
export const NO_APPROVED_REASON = reasonText('no_approved_periods') ?? 'No approved period';

/**
 * The line under a row of tiles that share one reason, or null when it would only repeat the card's incomplete note:
 * "No approved period" is said by "Totals are incomplete: 0 % of periods approved (180 periods not approved yet)" above the tiles
 * (UI review 39.3), so each tile shows "—" and the note says why once.
 */
export function sharedReasonLine(reason: string | null): string | null {
  return reason === NO_APPROVED_REASON ? null : reason;
}

/** A card's empty text when every period of the window is left out because none is approved yet (page 39 ruling 10). */
export const NO_APPROVED_PERIOD_TEXT = 'No approved period in this window yet.';

/** The Reports page's words for it, said of the chosen dates (page 40 ruling 7, UI review 40.3). */
export const NO_APPROVED_DATES_TEXT = 'No approved period on these dates yet.';

/**
 * The empty text of a card that shows approved figures only: "No approved period in this window yet." (or the page's own
 * `noApproved` words) when the response says periods were left out (missing or not approved), else the card's own text —
 * absence is not health.
 */
export function approvedEmptyText(response: Pick<AnalyticsResponse<unknown>, 'dataQuality'> | undefined, fallback: string, noApproved = NO_APPROVED_PERIOD_TEXT): string {
  const quality = response?.dataQuality;
  return quality && (quality.missingCount > 0 || quality.provisionalCount > 0) ? noApproved : fallback;
}

/** A Reports card's empty text: with Approved only and periods left out, "No approved period on these dates yet."; else its own words. */
export function reportEmptyText(approvedOnly: boolean, response: Pick<AnalyticsResponse<unknown>, 'dataQuality'> | undefined, own: string): string {
  return approvedOnly ? approvedEmptyText(response, own, NO_APPROVED_DATES_TEXT) : own;
}
