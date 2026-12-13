import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import { plural } from '@/features/ux-kit/format/plural';
import { ScopePlantTotalNotices } from '../components/scope-plant-total-note';
import { isMixedUnits } from '../model/statement-day';

/** The notices the response itself carries: periods left out of the total, units of measure that cannot be added. */
function noticeLines(first: LossStatementPage): string[] {
  const { incomplete } = first.data;
  const lines: string[] = [];
  if (incomplete !== null && incomplete > 0) {
    lines.push(`Incomplete: ${plural(incomplete, 'period', 'periods')} not in the total (no approved revision in this selection, or no calculation, target or actuals yet).`);
  }
  if (isMixedUnits(first)) lines.push('No total: the selected units report in different units of measure.');
  return lines;
}

/**
 * The statement card's ONE "!" (owner 13 Dec 2026, round 2): its hover lists each notice on its own line — periods
 * left out of the total, units of measure that cannot be added, the plant-total units note. Nothing when the total is whole.
 */
export function StatementNotes({ first }: { first: LossStatementPage }) {
  return <ScopePlantTotalNotices plantTotal={first.data.total?.plantTotal} lines={noticeLines(first)} testId="statement-notices" />;
}
