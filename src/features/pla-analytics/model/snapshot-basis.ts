import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { plural } from '@/features/ux-kit/format/plural';
import { policyVersionsLabel } from '@/features/ux-kit/labels';
import { localizeNumber, type DigitSystem } from '@/lib/dates';
import { coverageText, hasNoPeriod, NO_PERIOD_TEXT } from './display';

type Snapshot = AnalyticsResponse<{ calculationRunIds: string[] }>;

export interface BasisOptions {
  approvedOnly: boolean;
  /** an OEE card: the run's OEE policy keeps its name; elsewhere it is the calculation policy (UI review 1.4) */
  oee?: boolean;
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

/**
 * The incomplete figures' facts, said once (owner D11-3b): the share counted and how many periods are not in it. Those
 * periods exist, so they are "not approved yet" (Approved only) or "not calculated yet", never "missing"; a window
 * without any accounting period says that instead of a share of nothing (owner, 11 Dec 2026).
 */
function coverageFacts(response: Snapshot, approvedOnly: boolean, digits?: DigitSystem): string {
  if (hasNoPeriod(response)) return NO_PERIOD_TEXT;
  const missing = response.dataQuality.missingCount;
  const left = approvedOnly ? 'not approved yet' : 'not calculated yet';
  return `${coverageOf(response, approvedOnly, digits)}${missing > 0 ? ` (${plural(missing, 'period', 'periods')} ${left})` : ''}`;
}

export interface NoteOptions {
  approvedOnly: boolean;
  digits?: DigitSystem;
  /** the card's own clause after the coverage, e.g. the slices its figures leave out (page 4 ruling 7) */
  extra?: string | null;
}

/** The warning note's text: the coverage when incomplete and the card's own clause, joined by "; "; null when neither. */
export function snapshotNoteText(response: Snapshot | undefined, { approvedOnly, digits, extra }: NoteOptions): string | null {
  const parts = [isIncomplete(response) ? coverageFacts(response, approvedOnly, digits) : null, extra || null].filter((part): part is string => part !== null);
  return parts.length > 0 ? `${parts.join('; ')}.` : null;
}

/** The policy versions in words; outside OEE cards the run's OEE policy reads "Calculation policy" (UI review 1.4). */
export function basisPolicyText(refs: string | readonly string[] | null | undefined, oee = false): string {
  const label = policyVersionsLabel(refs);
  return oee ? label : label.replace(/\bOEE policy\b/g, 'Calculation policy');
}

/**
 * Where a card's figures come from, for its help dialog (owner D10): how many calculation runs, which policy
 * versions in words, the coverage and when the server produced them — never run ids or policy keys.
 */
export function snapshotBasisText(response: Snapshot, { approvedOnly, asOf, digits, oee }: BasisOptions): string {
  const runs = response.data.calculationRunIds.length;
  const parts = [
    localizeNumber(runs === 1 ? '1 calculation run' : `${runs} calculation runs`, digits),
    basisPolicyText(response.policyVersion, oee),
    coverageOf(response, approvedOnly, digits),
    asOf ? `as of ${asOf}` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}
