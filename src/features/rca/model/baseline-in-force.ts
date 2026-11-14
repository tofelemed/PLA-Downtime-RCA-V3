import type { RcaPostAction } from '@/api/v2/types/rca';
import type { RcaActionBaseline, RcaBaselineCorrection, RcaBaselineUsed } from '@/api/v2/types/rca-workflow';

/**
 * Owner, 14 Nov 2026 ("Keep approved until replaced"): an approved baseline correction stays in force until a newer
 * proposal is approved. These helpers pick which of the server's records to show; nothing is computed here.
 */

/** The approved correction in force when it is not the latest proposal (that one waits or was rejected); else null. */
export function keptCorrectionOf(baseline: RcaActionBaseline): RcaBaselineCorrection | null {
  const kept = baseline.approvedCorrection;
  if (kept?.status !== 'approved') return null;
  return baseline.correction?.status === 'approved' ? null : kept;
}

/** True when the baseline carries a correction, waiting, approved or rejected. */
export function hasCorrection(baseline: RcaActionBaseline): boolean {
  return Boolean(baseline.correction || baseline.approvedCorrection);
}

const SOURCE_WORDS: Readonly<Record<RcaBaselineUsed['source'], string>> = {
  corrected: 'the approved baseline correction',
  counted: 'the counted baseline',
};

/**
 * Which baseline the stored results were worked out from, as recorded with them: "The verdict and the realized
 * difference were worked out from the approved baseline correction." Null for results stored before the record.
 */
export function resultsBaselineText(postAction: RcaPostAction | null | undefined): string | null {
  const used = postAction?.realized.baselineUsed;
  if (!used) return null;
  const subject = postAction?.effectiveness?.baselineUsed ?'The verdict and the realized difference were' : 'The realized difference was';
  return `${subject} worked out from ${SOURCE_WORDS[used.source]}.`;
}

/** The Outcome card's line under a realized difference worked out from an approved correction. */
export const EXPECTED_FROM_CORRECTION = 'Expected from the approved baseline correction.';
