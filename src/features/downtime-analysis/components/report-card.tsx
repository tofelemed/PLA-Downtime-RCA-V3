import type { ReactNode } from 'react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { ReportCard as SplitHeadCard } from '@/features/pla-analytics/components/report-card';
import { KpiInfo } from '@/features/pla-analytics/dashboard/kpi-info';
import { isIncomplete, snapshotNoteText } from '@/features/pla-analytics/model/snapshot-basis';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type QueryLike } from '@/features/ux-kit/data-state-of';
import { policyVersionsLabel } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { StatusIcon } from '@/lib/icons';
import { formatRatio, INCOMPLETE_EXTRA } from '../model/kpi-display';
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
  response: RunResponse | undefined;
  isEmpty?: boolean;
  /** the card's own empty message (shown instead of the generic "No data for these dates") */
  emptyText?: string;
  /** what the figures mean, behind the ⓘ beside the title (cards not yet on card help) */
  info?: ReactNode;
  /** all of the card's help behind one button at the end of the head (owner D10); cards adopt it in their phase */
  help?: CardHelpContent;
  /** the page snapshot's status badge, beside the title (the page's first snapshot card, page 13 ruling 8) */
  status?: ReactNode;
  /** a row under the title the figures need (e.g. the reason level breadcrumb) */
  note?: ReactNode;
  actions?: ReactNode;
  /** false for widgets of the page snapshot: their runs and approval are stated once, on the page's first snapshot card */
  showMeta?: boolean;
  /** another card of the page states the incomplete note for the same snapshot (or the card writes its own) */
  sharedStatus?: boolean;
  /** the card's own clause after the coverage in its note; the calendar-basis pointer by default */
  incompleteExtra?: string | null;
  /** the band shows approved figures only (coverage reads "approved"; an approved set needs no badge) */
  approvedOnly?: boolean;
  /** opt-in: the title repeats the page's view row (page 14 ruling 4): a heading for screen readers only */
  titleHidden?: boolean;
  /** opt-in: a chart's legend on the head row, after the title (the stop timeline) */
  legend?: ReactNode;
  /** opt-in: the card's visible top line in the title's place, before the status (the reason level path, page 15 ruling 6) */
  lead?: ReactNode;
  /**
   * opt-in (owner 13 Dec 2026, the PLA card head): one slim head row — the title and the status badge at the start, the
   * actions, the "?" and the card's ONE "!" (`notices`, one hover line each) at the end; no note rows in the card
   */
  splitHead?: boolean;
  /** with `splitHead`: the card's notices, behind its one "!" (none: no glyph) */
  notices?: readonly string[];
  children: ReactNode;
}

/** The lead, then the status beside the title: the page's badge, else — for reads outside the page snapshot — the card's own; then the legend. */
function titleAsideOf({ title, info, status, response, showMeta = true, approvedOnly, legend, lead, help }: ReportCardProps): ReactNode {
  const meta = status ?? (response && showMeta ? <ReportMeta response={response} approvedOnly={approvedOnly} withInfo={!help} /> : null);
  if (!lead && !info && !meta && !legend) return null;
  return (
    <>
      {lead}
      {info && <KpiInfo label={title} text={info} />}
      {meta}
      {legend}
    </>
  );
}

/**
 * A report card in the PLA card look (UI review X20, shared `Section framed`): the head inside the frame with the
 * `text-base` title, its status badge, the actions and the one help button last; then the card's state around the
 * figures, with one warning note "Totals are incomplete: …" when periods lack a calculation (page 13 ruling 11).
 */
export function ReportCard(props: ReportCardProps) {
  const { title, testId, note, actions, help, titleHidden } = props;
  if (props.splitHead) return <SplitReportCard {...props} />;
  return (
    <Section framed title={title} titleHidden={titleHidden} titleAside={titleAsideOf(props) ?? undefined} actions={actions} help={help}>
      <div className="space-y-3">
        {note}
        <div data-testid={testId} className="space-y-2">
          <CardBody {...props} />
        </div>
      </div>
    </Section>
  );
}

/** The `splitHead` card: the PLA report card's slim head, the status as its badge and the notices as its one "!". */
function SplitReportCard(props: ReportCardProps) {
  const { title, testId, actions, help, titleHidden, status, notices = [] } = props;
  const glyph = notices.length > 0 ? <WarnGlyph text={notices} testId={`${testId}-notices`} /> : undefined;
  return (
    <SplitHeadCard title={title} titleHidden={titleHidden} help={help} badge={status} titleAside={glyph} actions={actions} splitHead>
      <div data-testid={testId} className="space-y-2">
        <CardBody {...props} sharedStatus />
      </div>
    </SplitHeadCard>
  );
}

/** The one warning note of an incomplete card: the share of periods counted, how many are missing, and the card's clause. */
function IncompleteNote({ response, approvedOnly = false, incompleteExtra }: Pick<ReportCardProps, 'response' | 'approvedOnly' | 'incompleteExtra'>) {
  const { digits } = useNumberFormat();
  if (!isIncomplete(response)) return null;
  const text = snapshotNoteText(response, { approvedOnly, digits, extra: incompleteExtra === undefined ? INCOMPLETE_EXTRA : incompleteExtra });
  return text ? (
    <WarningNote lead="Totals are incomplete:" testId="snapshot-incomplete">
      {text}
    </WarningNote>
  ) : null;
}

/** The state of the card's query around the figures; the card's own empty message when it has one. */
function CardBody({ query, response, isEmpty, emptyText, children, sharedStatus, approvedOnly, incompleteExtra }: ReportCardProps) {
  const state = dataStateOf(query, { isEmpty });
  if (state === 'empty' && emptyText) return <CardEmpty text={emptyText} />;
  return (
    <DataState state={state} error={query.error} onRetry={() => query.refetch()}>
      {!sharedStatus && <IncompleteNote response={response} approvedOnly={approvedOnly} incompleteExtra={incompleteExtra} />}
      {children}
    </DataState>
  );
}
