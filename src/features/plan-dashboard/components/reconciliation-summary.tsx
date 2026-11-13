import type { ReactNode } from 'react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { LedgerKind, PeriodAccountingView, RevisionSelector } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { Section } from '@/features/ux-kit/page-layout';
import { usePeriodStatementHelp } from '../hooks/use-period-statement-help';
import { usePeriodSummary } from '../hooks/use-period-summary';
import { useStatementHelp } from '../hooks/use-statement-help';
import type { StatementHelpOptions } from '../model/statement-help';
import { LossAccountingStatement } from './loss-accounting-statement';
import { ResidualStateBadge } from './residual-state-badge';
import { SliceFigures } from './slice-figures';

export interface ReconciliationSummaryProps {
  view: ReconciliationView;
  ledger?: LedgerKind;
  /** the run, its policies and "as of": the statement help's data basis */
  accounting?: AnalyticsResponse<PeriodAccountingView> | null;
  timezone?: string;
  /** the band's revision choice: the period summary whose residual state is shown (UI review 10.1); default current */
  shown?: RevisionSelector;
  /**
   * opt-in (UI review 10.4, X20): the "Accounting result" card of the period page — its head holds the title, the residual
   * state and the statement's help; the statement, the checks, the flags, the stops cross-check and `children` (the raw
   * calculation) are its body
   */
  framed?: boolean;
  /** framed only: the card's last part (the raw calculation disclosure) */
  children?: ReactNode;
}

const TITLE = 'Accounting result';

interface SummaryBodyProps {
  props: ReconciliationSummaryProps;
  helpOptions: StatementHelpOptions | undefined;
  statementActions?: ReactNode;
}

function SummaryBody({ props, helpOptions, statementActions }: SummaryBodyProps) {
  const { view, ledger = 'plan', timezone = 'UTC', framed = false } = props;
  return (
    <>
      {ledger === 'capacity' && (
        <p className="text-xs text-muted-foreground" data-testid="reconciliation-ledger-note">
          The reconciliation and the loss lines are always on the plan ledger (against the target). The capacity ledger is shown in the comparison and the waterfall below.
        </p>
      )}
      {view.statement && <LossAccountingStatement statement={view.statement} helpOptions={helpOptions} marker={false} captionInHead={framed} actions={statementActions} />}
      {view.slices.map((slice, index) => (
        <SliceFigures key={slice.sliceId} slice={slice} view={view} equation={!view.statement} withTolerance={index === 0 && Boolean(view.tolerance)} timezone={timezone} boxed={!framed} />
      ))}
      {view.slices.length === 0 && <p className="text-sm text-muted-foreground">No calculated product parts yet (recompute the period).</p>}
    </>
  );
}

/**
 * The period's loss accounting statement (Task 13; the server's figures) with the period's help texts (page 10 ruling
 * 13) and no revision marker of its own (the strip states the revision), then per product part the checks, flags and
 * the stops cross-check. The residual state is the period summary's (UI review 10.1, X22): beside the title of the
 * framed card, else beside the statement. Older servers without a statement show the plan identity per product part as
 * an equation, with its state from the product part's flags.
 */
export function ReconciliationSummary(props: ReconciliationSummaryProps) {
  const { view, ledger = 'plan', accounting = null, timezone = 'UTC', shown = 'current', framed = false } = props;
  const { residualState } = usePeriodSummary(view, shown);
  const helpOptions = usePeriodStatementHelp({ view, ledger, accounting, timezone });
  const help = useStatementHelp(view.statement, helpOptions);
  const badge = view.statement ? <ResidualStateBadge state={residualState} /> : null;
  if (!framed) {
    return (
      <div className="space-y-2" data-testid="reconciliation-summary">
        <SummaryBody props={props} helpOptions={helpOptions} statementActions={badge} />
      </div>
    );
  }
  return (
    <Section framed title={TITLE} headingLevel={3} titleAside={badge} help={help} attributes={{ 'data-testid': 'reconciliation-summary' }}>
      <div className="space-y-3">
        <SummaryBody props={props} helpOptions={helpOptions} />
        {props.children}
      </div>
    </Section>
  );
}
