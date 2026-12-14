import type { ReactNode } from 'react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { ReportCard as SlimHeadCard } from '@/features/pla-analytics/components/report-card';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type QueryLike } from '@/features/ux-kit/data-state-of';
import { policyVersionsLabel } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { StatusIcon } from '@/lib/icons';
import { formatRatio } from '../model/kpi-display';
import { FigureStatus } from './figure-status';

type RunResponse = AnalyticsResponse<{ calculationRunIds: string[] }>;

interface ReportMetaProps {
  response: RunResponse;
  approvedOnly?: boolean;
  /** false on a card with a help button: the runs, coverage and policy are its help's "Data basis" (page 15 ruling 7) */
  withInfo?: boolean;
}

/** What a figure set states about itself (UX03): approval as the badge; runs, coverage and policy versions behind its ⓘ. */
export function ReportMeta({ response, approvedOnly = false, withInfo = true }: ReportMetaProps) {
  const { digits, number } = useNumberFormat();
  const runs = response.data.calculationRunIds.length;
  const parts = [
    `Coverage ${formatRatio(String(response.coverage.ratio), 0, digits)}`,
    runs === 1 ? `${number(1)} calculation run` : `${number(runs)} calculation runs`,
    ...(response.policyVersion ? [policyVersionsLabel(response.policyVersion)] : []),
  ];
  return <FigureStatus provisional={response.isProvisional} approvedOnly={approvedOnly} info={withInfo ? parts.join(' · ') : undefined} testId="report-meta" data={{ 'data-run-count': runs }} />;
}

/**
 * A card's own empty result (e.g. no losses in the window: a real, good result, or no calculated period) in the centred
 * report empty style, without the generic "try other dates" hint; cards without a message keep the shared empty state.
 */
export function CardEmpty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center" data-state="empty" data-testid="card-empty">
      <StatusIcon.empty aria-hidden="true" className="h-6 w-6 text-muted-foreground" />
      <p className="font-medium">{text}</p>
    </div>
  );
}

export interface ReportCardProps {
  title: string;
  testId: string;
  query: QueryLike & { refetch: () => unknown };
  /** @deprecated the card states its runs and coverage through `status` and `notices`; accepted and ignored */
  response?: RunResponse;
  isEmpty?: boolean;
  /** the card's own empty message (shown instead of the generic "No data for these dates") */
  emptyText?: string;
  /** all of the card's help behind one "?" at the end of the head (owner D10, 14 Dec 2026) */
  help?: CardHelpContent;
  /** the page snapshot's status badge, beside the title (the page's first snapshot card, page 13 ruling 8) */
  status?: ReactNode;
  /** the card's own filters (selects, toggles): left-aligned after the title and its badge (owner 14 Dec 2026) */
  filters?: ReactNode;
  /** the card's own action buttons: at the right end, after the "?" and the "!" */
  actions?: ReactNode;
  /** @deprecated the status badge is the caller's (`status`); accepted and ignored */
  showMeta?: boolean;
  /** @deprecated the notices carry the approved-only wording; accepted and ignored */
  approvedOnly?: boolean;
  /** opt-in: the title repeats the page's view row (page 14 ruling 4): a heading for screen readers only */
  titleHidden?: boolean;
  /** @deprecated every card has the slim head since 14 Dec 2026; accepted and ignored */
  splitHead?: boolean;
  /** the card's notices, behind its one "!" at the end of the head (none: no glyph) */
  notices?: readonly string[];
  children: ReactNode;
}

/**
 * A report card in the PLA card look (owner 13–14 Dec 2026, the PLA slim head): the title, the status badge and the
 * card's filters at the start; the "?", the card's ONE "!" (`notices`, one hover line each) and its actions at the end;
 * then the card's state around the figures. No note rows in the card.
 */
export function ReportCard(props: ReportCardProps) {
  const { title, testId, filters, actions, help, titleHidden, status, notices = [] } = props;
  const glyph = notices.length > 0 ? <WarnGlyph text={notices} testId={`${testId}-notices`} /> : undefined;
  return (
    <SlimHeadCard title={title} titleHidden={titleHidden} help={help} badge={status} titleAside={glyph} filters={filters} actions={actions}>
      <div data-testid={testId} className="space-y-2">
        <CardBody {...props} />
      </div>
    </SlimHeadCard>
  );
}

/** The state of the card's query around the figures; the card's own empty message when it has one. */
function CardBody({ query, isEmpty, emptyText, children }: ReportCardProps) {
  const state = dataStateOf(query, { isEmpty });
  if (state === 'empty' && emptyText) return <CardEmpty text={emptyText} />;
  return (
    <DataState state={state} error={query.error} onRetry={() => query.refetch()}>
      {children}
    </DataState>
  );
}
