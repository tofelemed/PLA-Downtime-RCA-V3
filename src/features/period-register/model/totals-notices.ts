import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import { isMixedUnits } from '@/features/pla-analytics/model/statement-day';
import { plural } from '@/features/ux-kit/format/plural';

/** The plan chip's plan could not be read: the list falls back to the header scope and says so (never silently). */
export const PLAN_UNREAD = 'The plan in the link could not be read (deleted, or not in this plant): the header units and window apply.';

/** The "!" lines of the totals (SME S1, invariant 4: periods left out are counted, never dropped silently). */
export function totalsNotices(first: LossStatementPage | undefined, failed: boolean): string[] {
  if (failed) return ['The totals could not be read: the figures above show "—".'];
  if (!first) return [];
  const lines: string[] = [];
  const { incomplete } = first.data;
  if (incomplete !== null && incomplete > 0) {
    lines.push(`${plural(incomplete, 'period is', 'periods are')} not in the totals: no approved revision in this selection, or no calculation, target or actuals yet.`);
  }
  if (isMixedUnits(first)) lines.push('No totals: the units report in different units of measure.');
  return lines;
}
