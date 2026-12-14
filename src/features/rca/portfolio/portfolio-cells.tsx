import { Link } from 'react-router-dom';
import type { RcaPortfolioCauseKind, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { plural } from '@/features/ux-kit/format/plural';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { statusLabel } from '../model/rca-labels';
import { actionParts, NO_COUNTS, noCodeLabel, portfolioCasesHref, statusCasesHref } from './portfolio-model';

const LINK = 'text-primary underline-offset-2 hover:underline';

/** The row's name in the plain table text (the whole row opens, no link look); the link is the keyboard path. */
const NAME_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Why the no-code row opens nothing (ruling 23.5), on its hover: the investigation list cannot filter for "no code". */
const NO_LIST = 'No list for investigations without a code: the newest are in the row';

/** The code in its own cell (owner 14 Dec 2026, one value per cell); "—" on the no-code row. */
export function CodeCell({ row }: { row: RcaPortfolioRowView }) {
  return row.causeCode ? <>{row.causeCode.code}</> : <span className="text-muted-foreground">—</span>;
}

/**
 * The cause's name, the row's keyboard path to its investigations (the whole row opens them), with a neutral "Retired"
 * (ruling S8); the no-code row names what is missing by the chosen kind (23.5) and says on hover why it opens nothing.
 */
export function CauseCell({ row, kind }: { row: RcaPortfolioRowView; kind: RcaPortfolioCauseKind }) {
  const href = portfolioCasesHref(row.causeCode?.id ?? null);
  if (!row.causeCode || !href) {
    return (
      <span className="text-muted-foreground" title={NO_LIST}>
        {noCodeLabel(kind)}
      </span>
    );
  }
  const name = row.causeCode.name;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <Link to={href} className={NAME_LINK_CLASS} data-testid="portfolio-drill" data-code={row.causeCode.code} aria-label={`${name}: open its investigations`} title={`${name}: open its investigations`}>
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

/** "1 overdue" as a warning status with its glyph (D17, ruling 23.6); none when nothing is overdue. */
export function OverdueBadge({ overdue }: { overdue: number }) {
  const { number } = useNumberFormat();
  if (overdue === 0) return null;
  return (
    <StatusBadge tone="warning" icon={toneIcon('warning')} className="w-fit whitespace-nowrap">
      {number(overdue)} overdue
    </StatusBadge>
  );
}

/** Counts joined by " · ", each kept whole so a narrow column breaks between counts, not inside one (F2). */
export function CountParts({ parts }: { parts: readonly string[] }) {
  return (
    <>
      {parts.map((part, i) => (
        <span key={part}>
          {i > 0 && ' · '}
          <span className="whitespace-nowrap">{part}</span>
        </span>
      ))}
    </>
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
