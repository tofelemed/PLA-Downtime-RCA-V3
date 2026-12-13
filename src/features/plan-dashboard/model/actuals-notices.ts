import type { PeriodDetailView } from '@/api/v2/types/periods';
import { findingText } from './actuals-labels';

/** The declared basis in one line (backend `declared-ledger.ts` `actualOf`): the "!" of the Actuals card. */
export const DECLARED_ACTUALS_NOTE = 'Declared period: the statement uses the OT actual; these measured actuals count only without one.';

type DetailSlice = Pick<PeriodDetailView['slices'][number], 'productId' | 'actuals'>;

/** The Actuals card's one "!" (owner P02): its lines and its tone; no lines when there is nothing to say. */
export interface ActualsNotices {
  lines: string[];
  tone: 'warning' | 'danger';
}

/**
 * The declared basis and every finding of the period's actuals, one line each ("Problem: No readings in the period");
 * with several products each finding names its product. A problem makes the glyph red. Words only, no figure.
 */
export function actualsNotices(slices: readonly DetailSlice[], declared: boolean, nameOf: (productId: string) => string): ActualsNotices {
  const named = slices.length > 1;
  const findings = slices.flatMap((slice) =>
    (slice.actuals?.exceptions ?? []).map((finding) => ({
      problem: finding.severity === 'problem',
      line: `${named ? `${nameOf(slice.productId)}: ` : ''}${finding.severity === 'problem' ? 'Problem' : 'Note'}: ${findingText(finding)}`,
    })),
  );
  return {
    lines: [...(declared ? [DECLARED_ACTUALS_NOTE] : []), ...findings.map((finding) => finding.line)],
    tone: findings.some((finding) => finding.problem) ? 'danger' : 'warning',
  };
}
