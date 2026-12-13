import type { ReactNode } from 'react';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { StatementMarker } from '@/features/plan-dashboard/components/loss-accounting-statement';
import { useStatementHelp } from '@/features/plan-dashboard/hooks/use-statement-help';
import { statementRows, type StatementRow } from '@/features/plan-dashboard/model/loss-accounting-statement';
import { cn } from '@/lib/utils';
import { ReportCard } from '../components/report-card';
import { RULED_KEYS } from '../model/statement-day';
import { StatementFigure } from './statement-figure';

export interface StatementSheetProps {
  /** the statement of the window or the day; null when no complete period can be stated */
  statement: LossStatementView | null;
  /** the card's "!" glyphs (incomplete, mixed units, plant total) */
  notes?: ReactNode;
  /** the card head's right-hand actions (e.g. "Back to the event") */
  actions?: ReactNode;
  /** the words when there is no statement */
  emptyText: string;
  testId?: string;
}

function SheetRow({ row }: { row: StatementRow }) {
  return (
    <tr className={cn(RULED_KEYS.has(row.key) && 'border-t border-border-strong', row.total && 'font-semibold')} data-testid="statement-row" data-key={row.key} data-value={row.value ?? ''}>
      <th scope="row" className={cn('py-1.5 pe-3 text-left', row.total ? 'font-semibold' : 'font-normal')}>
        {row.label}
      </th>
      <td className="py-1.5 text-right">
        <StatementFigure value={row.value} negative={row.negative} />
      </td>
    </tr>
  );
}

/**
 * The statement as one compact accounting card (owner 13 Dec 2026): the rows in the owner's order (pla-sme §3.5) with
 * the optional ones only when not zero, rules above the shortfall and the two totals, the totals bold, the recovery
 * "−" between gross and net, unaccounted signed. One Approved / Provisional badge, the identity behind the "?", the
 * notices as "!" glyphs; the unit once in the title.
 */
export function StatementSheet({ statement, notes, actions, emptyText, testId = 'statement-sheet' }: StatementSheetProps) {
  const help = useStatementHelp(statement, { title: 'About the statement' });
  const title = statement?.uom ? `Statement · ${statement.uom}` : 'Statement';
  return (
    <ReportCard title={title} testId={testId} badge={statement ? <StatementMarker statement={statement} /> : undefined} help={help} titleAside={notes} actions={actions}>
      {statement ? (
        <table className="w-full text-[13px]" aria-label="Statement">
          <thead className="sr-only">
            <tr>
              <th scope="col">Figure</th>
              <th scope="col">{statement.uom ?? 'Quantity'}</th>
            </tr>
          </thead>
          <tbody>
            {statementRows(statement).map((row) => (
              <SheetRow key={row.key} row={row} />
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-[13px] text-muted-foreground">{emptyText}</p>
      )}
    </ReportCard>
  );
}
