import { useContext, type ReactNode } from 'react';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { ReportCard, type CardDataAttributes } from './report-card';
import { useReportChrome } from './use-report-chrome';
import { KpiInfo } from '../dashboard/kpi-info';
import { reportText } from '../model/report-text';
import { shownAsProvisional } from '../model/provisional';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type QueryLike } from '@/features/ux-kit/data-state-of';
import { HelpAfterTitle, type CardHelpContent } from '@/features/ux-kit/card-help';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { useCalendarPreference } from '@/lib/dates';
import { snapshotNoteText } from '../model/snapshot-basis';
import { SnapshotStatus } from './snapshot-status';

export interface AnalyticsCardProps {
  title: string;
  testId: string;
  query: QueryLike & { refetch: () => unknown; isFetching?: boolean; isPlaceholderData?: boolean };
  response: (Pick<AnalyticsResponse<unknown>, 'isProvisional'> & Partial<Pick<AnalyticsResponse<unknown>, 'coverage'>>) | undefined;
  /** the scope shows approved revisions only: missing periods are incomplete, not "Provisional" (same rule as the header) */
  approvedOnly?: boolean;
  isEmpty?: boolean;
  emptyText?: string;
  /** a label the figures need (scope or cohort note); not shown inside `ReportChrome` (Reports, PLA pages) */
  note?: ReactNode;
  /** what an operator needs to read the figures, behind an ⓘ beside the title (other pages only: the report look has no definitions) */
  info?: ReactNode;
  actions?: ReactNode;
  /** `data-*` attributes of the card element (e.g. the units and runs end-to-end tests read) */
  attributes?: CardDataAttributes;
  /** the rows or figures carry their own "Provisional" markers, so none beside the title */
  provisionalRows?: boolean;
  /** the card's "?" (owner P01 D4): its formula and at most one hard rule */
  help?: CardHelpContent;
  /** the title repeats the band's choices: read by screen readers only (owner page rules) */
  titleHidden?: boolean;
  /** the page states the incomplete note and the Provisional badge once for several cards (Repeat causes) */
  sharedStatus?: boolean;
  /** the page states the incomplete note once above several cards; each card keeps its own Provisional badge (OEE) */
  sharedNote?: boolean;
  /** the card's own clause in the incomplete note (e.g. the slices its figures leave out); none by default */
  incompleteExtra?: string | null;
  /** the card's one basis line on its header line (Capacity gap's rates in force, UI review 8.4); none by default */
  basis?: ReactNode;
  /** an OEE card (UI review 1.4); the help holds no data basis since owner P01 D4, so it changes nothing today */
  oeeBasis?: boolean;
  /** the card's own "!" glyphs (owner P01 D4), after the title and its "?": readings basis, truncation, unavailable columns */
  titleAside?: ReactNode;
  /** a status badge beside the title, before the Provisional mark (e.g. "Not valued", page 7 ruling 10); none by default */
  badge?: ReactNode;
  /** opt-in (report look, hidden title with actions): the "?", "!" and badges open the head row; see `ReportCard` */
  marksFirst?: boolean;
  children: ReactNode;
}

/**
 * One analytics widget: title, its own loading / empty / error state and the figures. The page-wide facts
 * (incomplete coverage, calculation runs, policy versions) are said once in the page header (UI guidelines
 * §2 "say it once"); the card carries at most a "Provisional" chip. While a new scope loads the previous
 * figures stay, under a thin refreshing bar. On the Reports page and the PLA analysis pages (`ReportChrome`)
 * it is a `ReportCard` (owner P01 D4): the title, its "?" with the formula only, and its "!" glyphs — incomplete
 * totals among them, one hover line each — no chip, caption or definitions; with Revision = Provisional one marker
 * beside the title when the response is provisional and its rows do not say so themselves.
 */
export function AnalyticsCard(props: AnalyticsCardProps) {
  const report = useReportChrome();
  return report ? <ReportAnalyticsCard {...props} /> : <PlainAnalyticsCard {...props} />;
}

const isRefreshing = (query: AnalyticsCardProps['query']) => Boolean(query.isPlaceholderData || (query.isFetching && !query.isLoading));

/**
 * The incomplete-data "!" of a card in the report look (owner P01 D4): "Totals are incomplete: …" as one hover line after
 * the title; null when the figures are complete or no snapshot context is set.
 */
function useIncompleteText({ response, approvedOnly, incompleteExtra }: Pick<AnalyticsCardProps, 'response' | 'approvedOnly' | 'incompleteExtra'>): string | null {
  const scope = useContext(AnalysisSnapshotContext);
  const { digits } = useCalendarPreference();
  if (!scope || !response || !hasSnapshot(response)) return null;
  const text = snapshotNoteText(response, { approvedOnly: approvedOnly ?? false, digits, extra: incompleteExtra });
  return text ? `Totals are incomplete: ${text}` : null;
}

function ReportAnalyticsCard(props: AnalyticsCardProps) {
  const { testId, query, response, help, actions, attributes, provisionalRows, titleHidden, sharedStatus, sharedNote, badge, basis, titleAside, marksFirst } = props;
  const title = reportText(props.title);
  const refreshing = isRefreshing(query);
  const incompleteText = useIncompleteText(props);
  const incomplete = sharedStatus || sharedNote || !incompleteText ? null : <WarnGlyph text={incompleteText} testId="snapshot-incomplete" />;
  return (
    <ReportCard
      title={title}
      testId={testId}
      help={help}
      titleHidden={titleHidden}
      badge={badge}
      basis={basis}
      titleAside={
        incomplete || titleAside ? (
          <>
            {incomplete}
            {titleAside}
          </>
        ) : undefined
      }
      actions={actions}
      marksFirst={marksFirst}
      attributes={attributes}
      provisional={!sharedStatus && !provisionalRows && response?.isProvisional === true}
      aria-busy={refreshing || undefined}
    >
      <CardBody {...props} refreshing={refreshing} />
    </ReportCard>
  );
}

function PlainAnalyticsCard(props: AnalyticsCardProps) {
  const { title, testId, query, response, note, info, actions, attributes, approvedOnly = false, badge, titleAside } = props;
  const refreshing = isRefreshing(query);
  return (
    <Card data-testid={testId} aria-busy={refreshing || undefined} {...attributes}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
        <div className="flex flex-wrap items-center gap-2">
          {info ? <HelpAfterTitle title={<CardTitle className="inline text-base">{title}</CardTitle>} help={<KpiInfo label={title} text={info} />} /> : <CardTitle className="text-base">{title}</CardTitle>}
          {titleAside}
          {badge}
          {shownAsProvisional(response, approvedOnly) && <Badge variant="secondary">Provisional</Badge>}
        </div>
        {actions}
      </CardHeader>
      <CardContent className="relative space-y-2">
        <CardBody
          {...props}
          refreshing={refreshing}
          lead={
            <>
              <CalculationDetails response={response} approvedOnly={approvedOnly} extra={props.incompleteExtra} />
              {note && <p className="text-xs text-muted-foreground">{note}</p>}
            </>
          }
        />
      </CardContent>
    </Card>
  );
}

/** The refreshing bar, what the card says above the figures (`lead`), then the figures or their state. */
function CardBody({ query, isEmpty, emptyText, children, refreshing, lead }: AnalyticsCardProps & { refreshing: boolean; lead?: ReactNode }) {
  const state = dataStateOf(query, { isEmpty });
  return (
    <>
      {refreshing && <div className="absolute inset-x-6 top-0 h-0.5 animate-pulse bg-primary/60" role="status" aria-label="Refreshing" />}
      {lead}
      <DataState state={state} error={query.error} onRetry={() => query.refetch()} detail={state === 'empty' ? emptyText : undefined}>
        {children}
      </DataState>
    </>
  );
}

function hasSnapshot(response: Pick<AnalyticsResponse<unknown>, 'isProvisional'>): response is AnalyticsResponse<{ calculationRunIds: string[] }> {
  return 'data' in response && 'coverage' in response && 'dataQuality' in response && 'asOf' in response;
}

/** Outside the report look with `AnalysisSnapshotContext` set: the incomplete-data note above the figures. */
function CalculationDetails({ response, approvedOnly, extra }: Pick<AnalyticsCardProps, 'response' | 'approvedOnly'> & { extra?: string | null }) {
  const scope = useContext(AnalysisSnapshotContext);
  if (!scope || !response || !hasSnapshot(response)) return null;
  return <SnapshotStatus response={response} approvedOnly={approvedOnly} extra={extra} />;
}
