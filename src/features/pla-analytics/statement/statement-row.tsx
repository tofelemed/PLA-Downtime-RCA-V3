import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { Button } from '@/components/ui/button';
import { LossAccountingStatement } from '@/features/plan-dashboard/components/loss-accounting-statement';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { STICKY_FIRST_CELL } from '@/features/ux-kit/data-table';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { STATEMENT_COLUMNS } from '../model/statement-page';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

/** Where a row shows its revision badge: its own column, under the period label (narrow screens), or nowhere. */
export type RevisionPlace = 'column' | 'cell' | 'none';

export interface StatementRowProps {
  row: LossStatementRowView;
  /** the row label: the unit and the shift (or "Day") */
  label: string;
  expanded: boolean;
  focused: boolean;
  onToggle: () => void;
  revision: RevisionPlace;
  /** the window mixes units of measure: each figure carries its unit */
  mixedUnits: boolean;
}

/** The row's revision as a status badge: tone, glyph and word (owner page rules). */
function RevisionBadge({ state }: { state: LossStatementRowView['revisionState'] }) {
  if (state === 'approved') return <StatusBadge tone="success" icon={StatusIcon.success}>Approved</StatusBadge>;
  if (state === 'provisional') return <StatusBadge tone="warning" icon={StatusIcon.pending}>Provisional</StatusBadge>;
  return <StatusBadge tone="neutral">Not in selection</StatusBadge>;
}

function FigureCells({ row, mixedUnits }: { row: LossStatementRowView; mixedUnits: boolean }) {
  const numbers = useNumberFormat();
  const statement = row.statement;
  return (
    <>
      {STATEMENT_COLUMNS.map(({ key }) => {
        const value = statement ? (statement[key] as string | null) : null;
        const sign = key === 'recovery' && value !== null && Number(value) !== 0 ? '−' : '';
        return (
          <td key={key} className="whitespace-nowrap px-2 py-1 text-right tabular-nums" data-testid={`statement-cell-${key}`} data-value={value ?? ''}>
            {value === null ? '—' : `${sign}${numbers.decimal(value, QUANTITY_DIGITS)}${mixedUnits && statement?.uom ? ` ${statement.uom}` : ''}`}
          </td>
        );
      })}
    </>
  );
}

function Expansion({ row, revision }: { row: LossStatementRowView; revision: RevisionPlace }) {
  const link = row.planId ? (
    <Link className="text-sm font-medium text-primary hover:underline" to={periodPath(row.planId, row.periodId)} data-testid="statement-period-link">
      Open the period
      <ExitGlyph />
    </Link>
  ) : null;
  return (
    <tr data-testid="statement-expansion" data-period-id={row.periodId}>
      <td colSpan={STATEMENT_COLUMNS.length + (revision === 'column' ? 2 : 1)} className="bg-surface-selected px-3 py-2">
        {row.statement ? (
          <LossAccountingStatement statement={row.statement} actions={link} embedded testId="statement-row-statement" fractionDigits={QUANTITY_DIGITS} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Nothing to state yet for this period (no {row.revisionState === null ? 'revision in this selection' : 'calculation'}). {link}
          </p>
        )}
      </td>
    </tr>
  );
}

/**
 * One period of the statement table: its ten figures, a toggle that expands it to the full statement with a
 * link to the period page; the focused row (opened from an event) is scrolled into view.
 */
export function StatementRow({ row, label, expanded, focused, onToggle, revision, mixedUnits }: StatementRowProps) {
  const ref = useRef<HTMLTableRowElement>(null);
  const selected = focused || expanded;
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView?.({ block: 'center' });
  }, [focused]);
  return (
    <>
      <tr ref={ref} className={cn('border-b', selected && 'bg-surface-selected')} data-testid="statement-table-row" data-period-id={row.periodId} data-focused={focused ? 'true' : undefined}>
        {/* the row's name stays at the start edge while the figures scroll (UI review 2.1); a selected row keeps its surface there */}
        <th scope="row" className={cn('px-2 py-1 text-left font-normal', STICKY_FIRST_CELL, selected && 'bg-surface-selected')}>
          <Button type="button" variant="ghost" size="sm" className="h-auto px-1 py-0 font-normal" aria-expanded={expanded} onClick={onToggle} data-testid="statement-row-toggle">
            {expanded ? '▾' : '▸'} {label}
          </Button>
          {revision === 'cell' && (
            <div className="mt-0.5 ps-1">
              <RevisionBadge state={row.revisionState} />
            </div>
          )}
        </th>
        {revision === 'column' && (
          <td className="px-2 py-1">
            <RevisionBadge state={row.revisionState} />
          </td>
        )}
        <FigureCells row={row} mixedUnits={mixedUnits} />
      </tr>
      {expanded && <Expansion row={row} revision={revision} />}
    </>
  );
}
