import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { LedgerKind, PeriodAccountingView } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { usePeriodStatementHelp } from '../hooks/use-period-statement-help';
import { LossAccountingStatement } from './loss-accounting-statement';
import { SliceFigures } from './slice-figures';

export interface ReconciliationSummaryProps {
  view: ReconciliationView;
  ledger?: LedgerKind;
  /** the run, its policies and "as of": the statement help's data basis */
  accounting?: AnalyticsResponse<PeriodAccountingView> | null;
  timezone?: string;
}

/**
 * The period's loss accounting statement (Task 13; the server's figures) with the period's help texts (page 10 ruling
 * 13) and no marker of its own (the strip states the revision), then per product part the checks, flags and the stops cross-check. Older servers without a statement show the
 * plan identity per product part as an equation.
 */
export function ReconciliationSummary({ view, ledger = 'plan', accounting = null, timezone = 'UTC' }: ReconciliationSummaryProps) {
  const help = usePeriodStatementHelp({ view, ledger, accounting, timezone });
  return (
    <div className="space-y-2" data-testid="reconciliation-summary">
      {ledger === 'capacity' && (
        <p className="text-xs text-muted-foreground" data-testid="reconciliation-ledger-note">
          The reconciliation and the loss lines are always on the plan ledger (against the target). The capacity ledger is shown in the comparison and the waterfall below.
        </p>
      )}
      {view.statement && <LossAccountingStatement statement={view.statement} helpOptions={help} marker={false} />}
      {view.slices.map((slice, index) => (
        <SliceFigures key={slice.sliceId} slice={slice} view={view} equation={!view.statement} withTolerance={index === 0 && Boolean(view.tolerance)} timezone={timezone} />
      ))}
      {view.slices.length === 0 && <p className="text-sm text-muted-foreground">No calculated slices yet (recompute the period).</p>}
    </div>
  );
}
