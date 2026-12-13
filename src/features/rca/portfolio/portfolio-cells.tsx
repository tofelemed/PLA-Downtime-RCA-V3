import { Link } from 'react-router-dom';
import type { RcaPortfolioCauseKind, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { plural } from '@/features/ux-kit/format/plural';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { statusLabel } from '../model/rca-labels';
import { CaseSample } from './portfolio-case-sample';
import { actionParts, NO_COUNTS, noCodeLabel, portfolioCasesHref, statusCasesHref } from './portfolio-model';
import { CodeNameText } from '@/features/ux-kit/format/code-name-text';

const LINK = 'text-primary underline-offset-2 hover:underline';

/** "CODE · Name" with a neutral "Retired" (ruling S8); the no-code row names what is missing by the band's kind (23.5). */
export function CauseCell({ row, kind }: { row: RcaPortfolioRowView; kind: RcaPortfolioCauseKind }) {
  if (!row.causeCode) return <span className="text-muted-foreground">{noCodeLabel(kind)}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span><CodeNameText record={row.causeCode} /></span>
      {!row.causeCode.active && (
        <StatusBadge tone="neutral" data-testid="portfolio-retired">
          Retired
        </StatusBadge>
      )}
    </span>
  );
}

/**
 * The investigations count is the drill (rulings 23.3, S9): the code's investigations with the exit glyph; the no-code
 * row's count is plain and says why it opens nothing (23.5).
 */
export function CasesCount({ row }: { row: RcaPortfolioRowView }) {
  const text = plural(row.cases.total, 'investigation', 'investigations');
  const href = portfolioCasesHref(row.causeCode?.id ?? null);
  if (!href || !row.causeCode) {
    return (
      <span>
        <span className="font-medium">{text}</span>
        <span className="block text-xs text-muted-foreground">No list for investigations without a code: the newest are below</span>
      </span>
    );
  }
  return (
    <Link to={href} className={`font-medium ${LINK}`} data-testid="portfolio-drill" data-code={row.causeCode.code}>
      {text}
      <ExitGlyph />
    </Link>
  );
}

/** "1 Closed · 1 Monitoring": each count opens the code's investigations of that status (Ask 23-1); plain on the no-code row. */
export function StatusCounts({ row }: { row: RcaPortfolioRowView }) {
  const { number } = useNumberFormat();
  const code = row.causeCode;
  return (
    <span className="text-xs text-muted-foreground">
      {row.cases.byStatus.map((s, i) => {
        const words = `${number(s.count)} ${statusLabel(s.status)}`;
        return (
          <span key={s.status}>
            {i > 0 && ' · '}
            {code ? (
              <Link to={statusCasesHref(code.id, s.status)} className={LINK}>
                {words}
              </Link>
            ) : (
              words
            )}
          </span>
        );
      })}
    </span>
  );
}

/** The count, the status counts and the newest investigations behind their disclosure (rulings 23.3, 23.4). */
export function CasesCell({ row }: { row: RcaPortfolioRowView }) {
  return (
    <span className="flex flex-col gap-1" data-testid="portfolio-cases">
      <CasesCount row={row} />
      <StatusCounts row={row} />
      <CaseSample row={row} />
    </span>
  );
}

/** "1 overdue" as a warning status with its glyph (D17, ruling 23.6); none when nothing is overdue. */
export function OverdueBadge({ overdue }: { overdue: number }) {
  const { number } = useNumberFormat();
  if (overdue === 0) return null;
  return (
    <StatusBadge tone="warning" icon={toneIcon('warning')} className="w-fit">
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
 * The actions of the row's investigations (ruling 23.6; screenshot check F2): "4 actions", then only the non-zero
 * counts ("2 done"), the overdue warning badge when one is overdue; "None" when the row has no action.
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
  return (
    <span className="flex flex-col gap-0.5 text-xs" data-testid="portfolio-actions">
      <span className="whitespace-nowrap text-sm font-medium">{plural(row.actions.total, 'action', 'actions')}</span>
      {parts.length > 0 && (
        <span className="text-muted-foreground">
          <CountParts parts={parts} />
        </span>
      )}
      <OverdueBadge overdue={row.actions.overdue} />
    </span>
  );
}
