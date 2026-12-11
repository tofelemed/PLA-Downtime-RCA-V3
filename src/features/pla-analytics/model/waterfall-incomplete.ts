import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { humanize } from '@/features/ux-kit/labels';
import { localizeNumber, type DigitSystem } from '@/lib/dates';
import { coverageText, hasNoPeriod, NO_PERIOD_TEXT } from './display';

type WaterfallResponse = AnalyticsResponse<ScopeWaterfallView>;

/** "98 % of periods calculated" when periods are missing; tolerant of a partial envelope (nothing to say then). */
function coveragePart(response: WaterfallResponse, approvedOnly: boolean, digits: DigitSystem): string | null {
  if (hasNoPeriod(response)) return NO_PERIOD_TEXT;
  const ratio = response.coverage?.ratio ?? 1;
  const missing = response.dataQuality?.missingCount ?? 0;
  return ratio < 1 || missing > 0 ? coverageText(formatRatio(String(ratio), 0, digits), approvedOnly) : null;
}

/** "1 period and 2 product parts of periods": a whole period (no calculation run) is a period, else a product part of one. */
function countedText(excluded: ScopeWaterfallView['excluded']): string {
  const periods = excluded.filter((entry) => entry.sliceId === null).length;
  const parts = excluded.length - periods;
  const words = [
    periods > 0 ? `${periods} ${periods === 1 ? 'period' : 'periods'}` : null,
    parts > 0 ? `${parts} ${parts === 1 ? 'product part of a period' : 'product parts of periods'}` : null,
  ];
  return words.filter((word): word is string => word !== null).join(' and ');
}

/** "2 product parts of periods left out (capacity not applicable, no calculation run)" when the server left some out (UI review X10). */
function excludedPart(response: WaterfallResponse, digits: DigitSystem): string | null {
  const excluded = response.data.excluded ?? [];
  if (excluded.length === 0) return null;
  const reasons = [...new Set(excluded.map((entry) => humanize(entry.reason).toLowerCase()))].join(', ');
  return localizeNumber(`${countedText(excluded)} left out (${reasons})`, digits);
}

/**
 * Why the overview totals are incomplete, said once (owner D6, 11 Nov 2026): the share of periods counted and the
 * periods or product parts of periods left out with their reasons, in one sentence; null when nothing is missing.
 */
export function incompleteText(response: WaterfallResponse, approvedOnly: boolean, digits: DigitSystem): string | null {
  const parts = [coveragePart(response, approvedOnly, digits), excludedPart(response, digits)].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join('; ') : null;
}
