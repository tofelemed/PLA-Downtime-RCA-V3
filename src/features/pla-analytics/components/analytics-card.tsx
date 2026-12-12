import { useContext, type ReactNode } from 'react';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { ReportCard, type CardDataAttributes } from './report-card';
import { SnapshotStatus } from './snapshot-status';
import { useReportChrome } from './use-report-chrome';
import { KpiInfo } from '../dashboard/kpi-info';
import { reportText } from '../model/report-text';
import { shownAsProvisional } from '../model/provisional';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type QueryLike } from '@/features/ux-kit/data-state-of';
import { HelpAfterTitle, type CardHelpContent, type HelpSection } from '@/features/ux-kit/card-help';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { snapshotBasisText } from '../model/snapshot-basis';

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
  /** what an operator needs to read the figures, behind an ⓘ beside the title */
  info?: ReactNode;
  actions?: ReactNode;
  /** `data-*` attributes of the card element (e.g. the units and runs end-to-end tests read) */
  attributes?: CardDataAttributes;
  /** the rows or figures carry their own "Provisional" markers, so none beside the title */
  provisionalRows?: boolean;
  /** further parts of the card's help dialog (owner D10), after "What it shows" (`info`) */
  help?: CardHelpContent;
  /** the title repeats the band's choices: read by screen readers only (owner page rules) */
  titleHidden?: boolean;
  /** the page states the incomplete note and the Provisional badge once for several cards (Repeat causes) */
  sharedStatus?: boolean;
  /** the page states the incomplete note once above several cards; each card keeps its own Provisional badge (OEE) */
  sharedNote?: boolean;
  /** the card's own clause in the incomplete note (e.g. the slices its figures leave out); none by default */
  incompleteExtra?: string | null;
  /** opt-in (Reports' OEE by day, page 40 ruling 9): a link at the end of the incomplete note, once for the card */
  noteLink?: ReactNode;
  /** the card's one basis line on its header line (Capacity gap's rates in force, UI review 8.4); none by default */
  basis?: ReactNode;
  /** an OEE card: its data basis names the OEE policy; other cards call it the calculation policy (UI review 1.4) */
  oeeBasis?: boolean;
  /** a status badge beside the title, before the Provisional mark (e.g. "Not valued", page 7 ruling 10); none by default */
  badge?: ReactNode;
  children: ReactNode;
}

/**
 * One analytics widget: title, its own loading / empty / error state and the figures. The page-wide facts
 * (incomplete coverage, calculation runs, policy versions) are said once in the page header (UI guidelines
 * §2 "say it once"); the card carries at most a "Provisional" chip. While a new scope loads the previous
 * figures stay, under a thin refreshing bar. On the Reports page and the PLA analysis pages (`ReportChrome`)
 * it is a `ReportCard`: the title and ⓘ only (no chip or caption), and with Revision = Provisional one marker
 * beside the title when the response is provisional and its rows do not say so themselves. On the PLA pages
 * (`AnalysisSnapshotContext`) the card says when its data is incomplete in one warning note, and its help dialog
 * holds what it shows and the data basis (owner D10, D11).
 */
export function AnalyticsCard(props: AnalyticsCardProps) {
  const report = useReportChrome();
  return report ? <ReportAnalyticsCard {...props} /> : <PlainAnalyticsCard {...props} />;
}

const isRefreshing = (query: AnalyticsCardProps['query']) => Boolean(query.isPlaceholderData || (query.isFetching && !query.isLoading));

const DATA_BASIS = 'Data basis';

/** The card's facts go into the help's own "Data basis" part when it has one (its revision and window words first), else last. */
function withBasis(sections: readonly HelpSection[], basis: string | null): HelpSection[] {
  if (!sections.some((section) => section.heading === DATA_BASIS)) return [...sections, ...(basis ? [{ heading: DATA_BASIS, text: basis }] : [])];
  if (!basis) return [...sections];
  return sections.map((section) => (section.heading === DATA_BASIS ? { ...section, text: <>{section.text} {basis}.</> } : section));
}

/**
 * The card's help on the PLA pages (owner D10): what it shows (`info`), the card's own parts and the data basis —
 * runs, policy versions, coverage and when the server produced the figures. Elsewhere only the card's own parts.
 */
function useCardHelp({ info, help, response, approvedOnly, oeeBasis }: Pick<AnalyticsCardProps, 'info' | 'help' | 'response' | 'approvedOnly' | 'oeeBasis'>): CardHelpContent | undefined {
  const scope = useContext(AnalysisSnapshotContext);
  const pref = useCalendarPreference();
  if (!scope) return help;
  const basis = response && hasSnapshot(response)
    ? snapshotBasisText(response, { approvedOnly: approvedOnly ?? false, oee: oeeBasis, asOf: response.asOf ? formatShortDateTime(response.asOf, { timeZone: scope.timezone, ...pref }) : null, digits: pref.digits })
    : null;
  const sections = withBasis([...(info ? [{ heading: 'What it shows', text: info }] : []), ...(help?.sections ?? [])], basis);
  return sections.length > 0 ? { ...help, sections } : undefined;
}

function ReportAnalyticsCard(props: AnalyticsCardProps) {
  const { testId, query, response, info, actions, attributes, provisionalRows, titleHidden, sharedStatus, sharedNote, badge, basis } = props;
  const title = reportText(props.title);
  const refreshing = isRefreshing(query);
  const onPlaPage = useContext(AnalysisSnapshotContext) !== null;
  const help = useCardHelp(props);
  return (
    <ReportCard
      title={title}
      testId={testId}
      info={onPlaPage ? undefined : info}
      help={help}
      titleHidden={titleHidden}
      badge={badge}
      basis={basis}
      actions={actions}
      attributes={attributes}
      provisional={!sharedStatus && !provisionalRows && response?.isProvisional === true}
      aria-busy={refreshing || undefined}
    >
      <CardBody {...props} refreshing={refreshing} lead={sharedStatus || sharedNote ? null : <CalculationDetails response={response} approvedOnly={props.approvedOnly} extra={props.incompleteExtra} link={props.noteLink} />} />
    </ReportCard>
  );
}

function PlainAnalyticsCard(props: AnalyticsCardProps) {
  const { title, testId, query, response, note, info, actions, attributes, approvedOnly = false, badge } = props;
  const refreshing = isRefreshing(query);
  return (
    <Card data-testid={testId} aria-busy={refreshing || undefined} {...attributes}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
        <div className="flex flex-wrap items-center gap-2">
          {info ? <HelpAfterTitle title={<CardTitle className="inline text-base">{title}</CardTitle>} help={<KpiInfo label={title} text={info} />} /> : <CardTitle className="text-base">{title}</CardTitle>}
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

/**
 * PLA analysis pages (`AnalysisSnapshotContext` set): the incomplete-data note and the runs / policies behind
 * "Details". Not on the Reports page and not on the PLA overview, whose header says it once for the page.
 */
function CalculationDetails({ response, approvedOnly, extra, link }: Pick<AnalyticsCardProps, 'response' | 'approvedOnly'> & { extra?: string | null; link?: ReactNode }) {
  const scope = useContext(AnalysisSnapshotContext);
  if (!scope || !response || !hasSnapshot(response)) return null;
  return <SnapshotStatus response={response} approvedOnly={approvedOnly} extra={extra} link={link} />;
}
