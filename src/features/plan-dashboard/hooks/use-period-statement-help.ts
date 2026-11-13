import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { LedgerKind, PeriodAccountingView } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCalendarPreference } from '@/lib/dates';
import { periodStatementHelp } from '../model/period-statement-help';
import type { StatementHelpOptions } from '../model/statement-help';
import { usePeriodRegime } from './use-period-regime';

export interface PeriodStatementHelpInput {
  view: ReconciliationView;
  ledger: LedgerKind;
  /** the run, its policies and "as of" of the shown revision; null before they load */
  accounting: AnalyticsResponse<PeriodAccountingView> | null;
  timezone: string;
}

/** The period statement's help texts (page 10 ruling 13) from the shown revision and its run; none without a statement. */
export function usePeriodStatementHelp({ view, ledger, accounting, timezone }: PeriodStatementHelpInput): StatementHelpOptions | undefined {
  const pref = useCalendarPreference();
  const { isDeclared } = usePeriodRegime(view);
  if (!view.statement) return undefined;
  const run = accounting?.data.run ?? null;
  return periodStatementHelp({ declared: isDeclared, ledger, revision: view.revision, run, policies: run?.policyVersions ?? [], asOf: accounting?.asOf ?? null, timezone, pref });
}
