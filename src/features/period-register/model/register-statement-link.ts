import type { RevisionSelector } from '@/api/v2/types/period-overview';
import { CHOSEN_DATES_KEY } from '@/features/pla-analytics/model/analytics-scope';
import { STATEMENT_PATH } from '@/features/pla-analytics/model/statement-page';

export interface StatementScope {
  unitIds: readonly string[];
  view: RevisionSelector;
  /** the plan chip's validity window (its own dates); absent, the statement reads the same header window */
  planWindow?: { from: string; to: string } | null;
}

/**
 * The Accounting statement with the register's scope (SME D2: a drill keeps its scope): the same units, the revision
 * ("Approved revision only" = Approved only, else drafts included) and, for the plan chip, the plan's dates. Without
 * the chip both pages read the header window, so it is not written into the address.
 */
export function registerStatementHref({ unitIds, view, planWindow }: StatementScope): string {
  const params = new URLSearchParams();
  if (planWindow) {
    params.set('from', planWindow.from);
    params.set('to', planWindow.to);
    params.set('window', CHOSEN_DATES_KEY);
  }
  if (unitIds.length > 0) params.set('units', [...unitIds].sort().join(','));
  if (view === 'approved') params.set('approved', '1');
  const query = params.toString();
  return `${STATEMENT_PATH}${query ? `?${query}` : ''}`;
}
