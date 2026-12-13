import type { ReactNode } from 'react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { LedgerKind, PeriodAccountingView, RevisionSelector } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { CloseChecksCard } from './close-checks-card';
import { LossValueCard } from './loss-value-card';
import { StatementCard } from './statement-card';

export interface AccountingBodyProps {
  view: ReconciliationView;
  ledger: LedgerKind;
  shown: RevisionSelector;
  accounting: AnalyticsResponse<PeriodAccountingView> | null;
  timezone: string;
  /** the period's History tab (the restatement, change proposals) */
  historyHref: string;
  /** the Loss lines card: the period page's editor, or the read-only lines of an approval */
  lines: ReactNode;
  /** the Accounting tab is shown (the period page keeps it mounted, hidden, on the other tabs) */
  active?: boolean;
}

/** The cards' report look: a card whose figures are not approved says "Provisional" beside its title; tables keep their own empty text. */
const ACCOUNTING_LOOK = { provisional: true, ownEmpty: true } as const;

/**
 * The Accounting tab (owner P02): the statement with its views beside the Close checks and the Loss value, then the loss
 * lines at full width. One composition for the period page and the period review approval, so the two never drift.
 */
export function AccountingBody({ view, ledger, shown, accounting, timezone, historyHref, lines, active = true }: AccountingBodyProps) {
  return (
    <ReportLookContext.Provider value={ACCOUNTING_LOOK}>
      <div className="space-y-4" data-testid="accounting-body">
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <StatementCard view={view} ledger={ledger} shown={shown} accounting={accounting} timezone={timezone} active={active} />
          <div className="space-y-4">
            <CloseChecksCard view={view} shown={shown} timezone={timezone} />
            <LossValueCard period={view} ledger={ledger} approvedOnly={shown === 'approved'} historyHref={historyHref} active={active} />
          </div>
        </div>
        {lines}
      </div>
    </ReportLookContext.Provider>
  );
}
