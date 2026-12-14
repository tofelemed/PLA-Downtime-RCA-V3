import type { ReactNode } from 'react';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { CardHelp, type CardHelpContent } from '@/features/ux-kit/card-help';
import { HEAD_CELL } from '@/features/ux-kit/data-table';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { useStatementHelp } from '../hooks/use-statement-help';
import { statementMarker, statementRows, type StatementRow } from '../model/loss-accounting-statement';
import type { StatementHelpOptions } from '../model/statement-help';

export interface LossAccountingStatementProps {
  statement: LossStatementView;
  /** heading above the table (e.g. "Day accounting"); none = no heading */
  title?: string;
  /** a link or note beside the marker (e.g. to the period) */
  actions?: ReactNode;
  /** inside a card that already carries the Approved / Provisional marker and the help (an opened per-day row) */
  embedded?: boolean;
  /** opt-in: the host's own help texts (the period page, page 10 ruling 13); the PLA statement texts when absent */
  helpOptions?: StatementHelpOptions;
  /**
   * opt-in false: the host already shows the revision's state (the period page's strip, page 10 check), so the card
   * keeps its help but drops its own Approved / Provisional marker (owner rule: each fact once)
   */
  marker?: boolean;
  /**
   * opt-in (UI review X20): the host's card head carries the caption, the marker and the help (the period page's
   * "Accounting result" card, the folded day statement), so the statement is its table alone — no header row, no
   * caption in the table head; the unit stays in the column head, in the report table-header look
   */
  captionInHead?: boolean;
  testId?: string;
}

function Figure({ row }: { row: StatementRow }) {
  const numbers = useNumberFormat();
  if (row.value === null) return <span className="text-muted-foreground">—</span>;
  // the unit is the column heading (owner D8 item 2), so the figure is the number only
  return (
    <span className="whitespace-nowrap tabular-nums">
      {row.negative && Number(row.value) !== 0 ? '−' : ''}
      {numbers.decimal(row.value, QUANTITY_DIGITS)}
    </span>
  );
}

function StatementTableRow({ row }: { row: StatementRow }) {
  return (
    <tr className={cn('border-b last:border-b-0', row.total && 'font-semibold')} data-testid="statement-row" data-key={row.key} data-value={row.value ?? ''}>
      <th scope="row" className="py-1 pr-3 text-left font-normal">
        <span className={cn(row.total && 'font-semibold')}>{row.label}</span>
      </th>
      <td className="py-1 text-right">
        <Figure row={row} />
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
  help: CardHelpContent | undefined;
  marker: boolean;
}

/** Title and the one marker at the start; the one help button then the host's actions at the end (owner 14 Dec 2026); embedded with nothing to show, no header. */
function StatementHeader({ statement, title, heading, actions, embedded, help, marker }: StatementHeaderProps) {
  if (embedded && !title && !actions) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {title && <h3 className="text-sm font-semibold">{title}</h3>}
      {!embedded && marker && <StatementMarker statement={statement} />}
      <HeaderEnd help={embedded ? undefined : help} heading={heading} actions={actions} />
    </div>
  );
}

/** The header's right end (owner 14 Dec 2026): the one help button, then the host's actions; nothing when it has neither. */
function HeaderEnd({ help, heading, actions }: Pick<StatementHeaderProps, 'help' | 'heading' | 'actions'>) {
  if (!help && !actions) return null;
  return (
    <span className="ms-auto flex flex-wrap items-center gap-2">
      {help && <CardHelp cardTitle={heading} content={help} />}
      {actions}
    </span>
  );
}

/** The column heads: the caption and the unit, or — with the caption in the card head — the unit alone, report look. */
function StatementHead({ uom, captionInHead }: { uom: string | null; captionInHead: boolean }) {
  if (captionInHead) {
    return (
      <tr className="border-b">
        <th scope="col" className={cn(HEAD_CELL, 'py-1 text-left')}>
          <span className="sr-only">Figure</span>
        </th>
        <th scope="col" className={cn(HEAD_CELL, 'py-1 text-right')}>
          <span className="normal-case">{uom ?? 'Quantity'}</span>
        </th>
      </tr>
    );
  }
  return (
    <tr className="border-b text-xs text-muted-foreground">
      <th scope="col" className="py-1 text-left font-medium">
        Accounting result
      </th>
      <th scope="col" className="py-1 text-right font-medium">
        {uom ?? 'Quantity'}
      </th>
    </tr>
  );
}

/**
 * The loss accounting statement (owner requirement, 27 Oct 2026): planned, actual, shortfall, the losses by
 * kind, gross attributed, recovery, net accounted and unaccounted loss, the unit once in the heading. Stand-alone
 * it carries one Approved / Provisional marker and one help button whose dialog holds the identity and every
 * row's meaning (owner D10, D11); `embedded` inside a card that already has both, it shows neither.
 * Pure presentation: every figure is the server's.
 */
export function LossAccountingStatement({ statement, title, actions, embedded = false, helpOptions, marker = true, captionInHead = false, testId = 'loss-statement' }: LossAccountingStatementProps) {
  const rows = statementRows(statement);
  const help = useStatementHelp(statement, helpOptions);
  const heading = title ?? 'Accounting result';
  return (
    <section className="space-y-2" data-testid={testId} data-revision-state={statement.revisionState}>
      {!captionInHead && <StatementHeader statement={statement} title={title} heading={heading} actions={actions} embedded={embedded} help={help} marker={marker} />}
      <table className="w-full max-w-xl text-sm" aria-label={heading}>
        <thead>
          <StatementHead uom={statement.uom} captionInHead={captionInHead} />
        </thead>
        <tbody>
          {rows.map((row) => (
            <StatementTableRow key={row.key} row={row} />
          ))}
        </tbody>
      </table>
    </section>
  );
}
