import { Link } from 'react-router-dom';
import type { RcaPortfolioCauseKind, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { plural } from '@/features/ux-kit/format/plural';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { CutText } from '../components/cut-text';
import { statusLabel } from '../model/rca-labels';
import { actionParts, MIXED, NO_COUNTS, noCodeLabel, portfolioCasesHref, statusCasesHref } from './portfolio-model';

const LINK = 'text-primary underline-offset-2 hover:underline';

/** The row's name in the plain table text (the whole row opens, no link look); the link is the keyboard path. */
const NAME_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The no-code row's keyboard path to its newest investigations (the whole row opens them in a dialog, ruling 23.5). */
const NO_LIST = 'No list for investigations without a code: open the newest of them';

/** The code in its own cell (owner 14 Dec 2026, one value per cell), one line with the full code on hover; "—" on the no-code row. */
export function CodeCell({ row }: { row: RcaPortfolioRowView }) {
  return row.causeCode ? <CutText widthClass="max-w-[7rem]">{row.causeCode.code}</CutText> : <span className="text-muted-foreground">—</span>;
}

export interface CauseCellProps {
  row: RcaPortfolioRowView;
  kind: RcaPortfolioCauseKind;
  /** the wide table: the name on one line, cut with the full name on hover (owner 16 Dec 2026) */
  cut?: boolean;
  /** the no-code row: opens its newest investigations (the list cannot filter for "no code") */
  onOpenSample?: () => void;
}

/**
 * The cause's name, the row's keyboard path to its investigations (the whole row opens them), with a neutral "Retired"
 * (ruling S8); the no-code row names what is missing by the chosen kind (23.5) and opens its newest investigations.
 */
export function CauseCell({ row, kind, cut = false, onOpenSample }: CauseCellProps) {
  const href = portfolioCasesHref(row.causeCode?.id ?? null);
  if (!row.causeCode || !href) {
    return (
      <button type="button" className={`${NAME_LINK_CLASS} text-left text-muted-foreground`} title={NO_LIST} aria-label={`${noCodeLabel(kind)}: open the newest investigations`} onClick={onOpenSample} data-testid="portfolio-no-code">
        {noCodeLabel(kind)}
      </button>
    );
  }
  const name = row.causeCode.name;
  const label = `${name}: open its investigations`;
  return (
    <span className={cut ? 'flex items-center gap-2' : 'inline-flex flex-wrap items-center gap-x-2 gap-y-1'}>
      <Link to={href} className={`${NAME_LINK_CLASS} ${cut ? 'block min-w-0 max-w-[11rem] truncate' : ''}`} data-testid="portfolio-drill" data-code={row.causeCode.code} aria-label={label} title={label}>
        {name}
      </Link>
      {!row.causeCode.active && (
        <StatusBadge tone="neutral" data-testid="portfolio-retired">
          Retired
        </StatusBadge>
      )}
    </span>
  );
}

/** The number of investigations opened in the window that name the code (the row opens them). */
export function CasesCount({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  return <span data-testid="portfolio-cases">{number(row.cases.total)}</span>;
}

/** "1 Closed · 1 Monitoring": each count opens the code's investigations of that status (Ask 23-1); plain on the no-code row. */
export function StatusCounts({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  const code = row.causeCode;
  return (
    <span data-testid="portfolio-statuses">
      {row.cases.byStatus.map((s, i) => {
        const words = `${number(s.count)} ${statusLabel(s.status)}`;
        return (
          <span key={s.status}>
            {i > 0 && ' · '}
            {code ? (
              <Link to={statusCasesHref(code.id, s.status)} className={`${LINK} whitespace-nowrap`}>
                {words}
              </Link>
            ) : (
              <span className="whitespace-nowrap">{words}</span>
            )}
          </span>
        );
      })}
    </span>
  );
}

/**
 * The statuses in one value (owner 16 Dec 2026): "2 Closed" when every investigation shares one status, else "Mixed";
 * the breakdown "1 Closed · 1 Monitoring" on its hover and for screen readers. The status lists sit on the row's drill.
 */
export function StatusCell({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  const parts = row.cases.byStatus.map((s) => `${number(s.count)} ${statusLabel(s.status)}`);
  return <CompactCounts parts={parts} widthClass="max-w-[8rem]" testId="portfolio-statuses" />;
}

export interface CompactCountsProps {
  parts: readonly string[];
  /** the most one count in words may take (cut with the full words on hover) */
  widthClass: string;
  testId: string;
}

/** One count in words, "Mixed" for several (breakdown on hover and for screen readers), "None" for none. */
export function CompactCounts({ parts, widthClass, testId }: CompactCountsProps) {
  if (parts.length === 0) {
    return (
      <span className="text-muted-foreground" data-testid={testId}>
        {NO_COUNTS}
      </span>
    );
  }
  if (parts.length === 1) {
    return (
      <CutText widthClass={widthClass} testId={testId}>
        {parts[0]}
      </CutText>
    );
  }
  const detail = parts.join(' · ');
  return (
    <span className="whitespace-nowrap underline decoration-dotted underline-offset-2" title={detail} data-testid={testId}>
      {MIXED}
      <span className="sr-only">: {detail}</span>
    </span>
  );
}

/**
 * "1 overdue" as a warning status with its glyph (D17, ruling 23.6); none when nothing is overdue. `compact`: the wide
 * table's cell under the "Overdue" heading, the count alone in the badge, "1 overdue" on its hover and for screen readers.
 */
export function OverdueBadge({ overdue, compact = false }: { overdue: number; compact?: boolean }) {
  const { number } = useNumberFormat();
  if (overdue === 0) return null;
  const words = `${number(overdue)} overdue`;
  return (
    <StatusBadge tone="warning" icon={toneIcon('warning')} className="w-fit whitespace-nowrap" title={compact ? words : undefined}>
      {compact ? (
        <>
          <span aria-hidden>{number(overdue)}</span>
          <span className="sr-only">{words}</span>
        </>
      ) : (
        words
      )}
    </StatusBadge>
  );
}

/**
 * The actions of the row's investigations (ruling 23.6; F2), one value per cell: "4 actions", the non-zero states
 * ("2 open · 1 done") on its hover and for screen readers; "None" when the row has no action. Overdue has its own column.
 */
export function ActionsCell({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  const parts = actionParts(row.actions, number);
  if (row.actions.total === 0 && parts.length === 0) {
    return (
      <span className="text-muted-foreground" data-testid="portfolio-actions">
        {NO_COUNTS}
      </span>
    );
  }
  const detail = parts.join(' · ');
  return (
    <span className="whitespace-nowrap" data-testid="portfolio-actions" title={detail || undefined}>
      {plural(row.actions.total, 'action', 'actions')}
      {detail && <span className="sr-only">: {detail}</span>}
    </span>
  );
}
