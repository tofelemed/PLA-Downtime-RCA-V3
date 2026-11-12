import type { ReactNode } from 'react';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { CardHelp } from '@/features/ux-kit/card-help';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { statementMarker, statementRows, type StatementRow } from '../model/loss-accounting-statement';
import { statementHelp } from '../model/statement-help';

const DIGITS = 3;

export interface LossAccountingStatementProps {
  statement: LossStatementView;
  /** heading above the table (e.g. "Day accounting"); none = no heading */
  title?: string;
  /** a link or note beside the marker (e.g. to the period) */
  actions?: ReactNode;
  /** inside a card that already carries the Approved / Provisional marker and the help (an opened per-day row) */
  embedded?: boolean;
  /** decimals of the figures: the PLA pages pass the plant's 2 (owner D16); other hosts keep 3 until their own phase */
  fractionDigits?: number;
  testId?: string;
}

function Figure({ row, digits }: { row: StatementRow; digits: number }) {
  const numbers = useNumberFormat();
  if (row.value === null) return <span className="text-muted-foreground">—</span>;
  // the unit is the column heading (owner D8 item 2), so the figure is the number only
  return (
    <span className="whitespace-nowrap tabular-nums">
      {row.negative && Number(row.value) !== 0 ? '−' : ''}
      {numbers.decimal(row.value, digits)}
    </span>
  );
}

function StatementTableRow({ row, digits }: { row: StatementRow; digits: number }) {
  return (
    <tr className={cn('border-b last:border-b-0', row.total && 'font-semibold')} data-testid="statement-row" data-key={row.key} data-value={row.value ?? ''}>
      <th scope="row" className="py-1 pr-3 text-left font-normal">
        <span className={cn(row.total && 'font-semibold')}>{row.label}</span>
      </th>
      <td className="py-1 text-right">
        <Figure row={row} digits={digits} />
      </td>
    </tr>
  );
}

/** Approved only when every included revision is approved, else Provisional: tone, glyph and word (one per card). */
export function StatementMarker({ statement }: { statement: LossStatementView }) {
  const marker = statementMarker(statement);
  return (
    <StatusBadge tone={marker === 'Approved' ? 'success' : 'warning'} icon={marker === 'Approved' ? StatusIcon.success : StatusIcon.pending} data-testid="statement-marker">
      {marker}
    </StatusBadge>
  );
}

interface StatementHeaderProps {
  statement: LossStatementView;
  title?: string;
  heading: string;
  actions?: ReactNode;
  embedded: boolean;
  format: (value: string | null) => string;
}

/** Title, the one marker, the host's actions and the one help button; embedded with nothing to show, no header. */
function StatementHeader({ statement, title, heading, actions, embedded, format }: StatementHeaderProps) {
  if (embedded && !title && !actions) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {title && <h3 className="text-sm font-semibold">{title}</h3>}
      {!embedded && <StatementMarker statement={statement} />}
      {actions}
      {!embedded && (
        <span className="ms-auto">
          <CardHelp cardTitle={heading} content={statementHelp(statement, format)} />
        </span>
      )}
    </div>
  );
}

/**
 * The loss accounting statement (owner requirement, 27 Oct 2026): planned, actual, shortfall, the losses by
 * kind, gross attributed, recovery, net accounted and unaccounted loss, the unit once in the heading. Stand-alone
 * it carries one Approved / Provisional marker and one help button whose dialog holds the identity and every
 * row's meaning (owner D10, D11); `embedded` inside a card that already has both, it shows neither.
 * Pure presentation: every figure is the server's.
 */
export function LossAccountingStatement({ statement, title, actions, embedded = false, testId = 'loss-statement', fractionDigits = DIGITS }: LossAccountingStatementProps) {
  const numbers = useNumberFormat();
  const rows = statementRows(statement);
  const unit = statement.uom ?? '';
  const format = (value: string | null) => (value === null ? '—' : `${numbers.decimal(value, fractionDigits)} ${unit}`.trim());
  const heading = title ?? 'Accounting result';
  return (
    <section className="space-y-2" data-testid={testId} data-revision-state={statement.revisionState}>
      <StatementHeader statement={statement} title={title} heading={heading} actions={actions} embedded={embedded} format={format} />
      <table className="w-full max-w-xl text-sm" aria-label={heading}>
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th scope="col" className="py-1 text-left font-medium">
              Accounting result
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              {statement.uom ?? 'Quantity'}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <StatementTableRow key={row.key} row={row} digits={fractionDigits} />
          ))}
        </tbody>
      </table>
    </section>
  );
}
