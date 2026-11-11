import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { plural } from '@/features/ux-kit/format/plural';
import { policyVersionsLabel } from '@/features/ux-kit/labels';
import { localizeNumber, type DigitSystem } from '@/lib/dates';
import { coverageText } from './display';

type Snapshot = AnalyticsResponse<{ calculationRunIds: string[] }>;

export interface BasisOptions {
  approvedOnly: boolean;
  /** "11 Nov 23:01" in the plant's format, or null */
  asOf: string | null;
  digits?: DigitSystem;
}

/** The coverage words: "98 % of periods calculated" (or "approved" with Approved only). */
function coverageOf(response: Snapshot, approvedOnly: boolean, digits?: DigitSystem): string {
  return coverageText(formatRatio(String(response.coverage.ratio), 0, digits), approvedOnly);
}

/** The figures are incomplete: some periods lack a calculation (or approval), or the server reports missing data. */
export function isIncomplete(response: Snapshot | undefined): response is Snapshot {
  return response !== undefined && (response.coverage.ratio < 1 || response.dataQuality.missingCount > 0);
}

/** The incomplete note's facts, said once: the share counted and how many periods are missing (owner D11-3b). */
export function incompleteNoteText(response: Snapshot, approvedOnly: boolean, digits?: DigitSystem): string {
  const missing = response.dataQuality.missingCount;
  return `${coverageOf(response, approvedOnly, digits)}${missing > 0 ? ` (${plural(missing, 'period', 'periods')} missing)` : ''}.`;
}

/**
 * Where a card's figures come from, for its help dialog (owner D10): how many calculation runs, which policy
 * versions in words, the coverage and when the server produced them — never run ids or policy keys.
 */
export function snapshotBasisText(response: Snapshot, { approvedOnly, asOf, digits }: BasisOptions): string {
  const runs = response.data.calculationRunIds.length;
  const parts = [
    localizeNumber(runs === 1 ? '1 calculation run' : `${runs} calculation runs`, digits),
    policyVersionsLabel(response.policyVersion),
    coverageOf(response, approvedOnly, digits),
    asOf ? `as of ${asOf}` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}
