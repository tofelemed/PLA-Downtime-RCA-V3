import { useChronicSporadic } from '@/api/v2/queries/ops-reports';
import type { ChronicRowView, Quadrant } from '@/api/v2/types/ops-reports';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';
import { assetStopsDrill, reasonStopsDrill, stopsToCodeDrill } from '@/features/pla-analytics/reports/report-drill';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { RowLink } from '@/features/pla-analytics/reports/report-row-link';
import { useChronicGroup, type ChronicGroup } from '@/features/pla-analytics/reports/use-report-own-params';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { NumberText } from '@/features/ux-kit/number-text';
import { ReportExportBar } from '../components/report-export-bar';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

const QUADRANT_LABELS: Record<Quadrant, { label: string; advice: string }> = {
  chronic: { label: 'Chronic', advice: 'frequent and short: find the systematic cause (RCA)' },
  sporadic: { label: 'Sporadic', advice: 'rare and long: restore fast, prevent the failure mode' },
  major: { label: 'Major', advice: 'frequent and long: first priority' },
  minor: { label: 'Minor', advice: 'rare and short' },
};

/** Where a cause leads (page 40 ruling 15): its stops, the stops still to code, or nowhere for a missing asset. */
function causeLink(row: ChronicRowView, groupBy: ChronicGroup, scope: AnalyticsScope): string | null {
  if (row.key) return groupBy === 'asset' ? assetStopsDrill(scope, row.key) : reasonStopsDrill(scope, row.key);
  return groupBy === 'reason' ? stopsToCodeDrill(scope) : null;
}

function Cause({ row, groupBy, scope }: { row: ChronicRowView; groupBy: ChronicGroup; scope: AnalyticsScope }) {
  const missing = groupBy === 'asset' ? 'No asset recorded' : 'Not coded';
  const name = row.label ?? (row.key ? 'Unknown' : missing);
  const to = causeLink(row, groupBy, scope);
  return (
    <span data-testid="chronic-row" data-quadrant={row.quadrant ?? ''}>
      {to ? <RowLink to={to}>{name}</RowLink> : name}
    </span>
  );
}

function columnsOf(groupBy: ChronicGroup, scope: AnalyticsScope): Array<DataTableColumn<ChronicRowView>> {
  return [
    { id: 'name', header: 'Cause', cell: (r) => <Cause row={r} groupBy={groupBy} scope={scope} /> },
    { id: 'stops', header: 'Stops', align: 'right', cell: (r) => <NumberText value={r.stops} /> },
    { id: 'seconds', header: 'Downtime', align: 'right', nowrap: true, cell: (r) => <DurationText seconds={r.seconds} /> },
    { id: 'mean', header: 'Mean stop', align: 'right', nowrap: true, cell: (r) => (r.meanSeconds === null ? '—' : <DurationText seconds={r.meanSeconds} />) },
    {
      id: 'quadrant',
      header: 'Pattern',
      // a classification, not a state: one neutral badge; the advice is in the card's help (page 40 ruling 12)
      cell: (r) => (r.quadrant ? <StatusBadge tone="neutral" data-testid="chronic-pattern">{QUADRANT_LABELS[r.quadrant].label}</StatusBadge> : 'Not classified'),
    },
  ];
}

/** Each pattern and what to do about it, then R7's rule and where rows lead, in the card's help (page 40 ruling 8). */
const PATTERN_HELP = ((rule) => ({
  ...rule,
  sections: [{ heading: 'Patterns', terms: Object.values(QUADRANT_LABELS).map((entry) => ({ term: entry.label, text: `${entry.advice.charAt(0).toUpperCase()}${entry.advice.slice(1)}.` })) }, ...rule.sections],
}))(ruleHelpOf(OPS_REPORT_HELP.chronic));

/** What the card shows and where the patterns are cut (the card's own text): the medians of the chosen dates. */
function shownText(stops: string | null, mean: string | null) {
  if (stops === null || mean === null) return OPS_REPORT_HELP.chronic.shows;
  return (
    <>
      {OPS_REPORT_HELP.chronic.shows}{' '}
      <span data-testid="chronic-medians">
        Cut at the medians of these dates: <NumberText value={stops} fractionDigits={1} /> stops and a mean stop of <DurationText seconds={mean} />. Chronic = more stops than the median and shorter;
        sporadic = fewer and longer.
      </span>
    </>
  );
}

/**
 * Chronic vs sporadic losses (R7, production engineer): unplanned stops per reason or asset by frequency and
 * mean length, each placed against the medians of the chosen dates — chronic losses call for a systematic
 * fix, sporadic ones for prevention of the failure mode. The grouping is the band's (`?groupBy=`, page 40 ruling 4).
 */
export function ChronicSporadicReport({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const { groupBy } = useChronicGroup();
  const query = useChronicSporadic({ ...scopeBase(scope), groupBy }, env.timezone);
  const data = query.data?.data;
  const columns = useReportColumns(columnsOf(groupBy, scope));
  return (
    <AnalyticsCard
      title="Chronic and sporadic losses"
      testId="chronic-sporadic"
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={data !== undefined && data.rows.length === 0}
      emptyText="No unplanned stops on these dates."
      actions={<ReportExportBar kind="chronic" query={{ ...scopeBase(scope), groupBy }} timezone={env.timezone} />}
      info={shownText(data?.medianStops ?? null, data?.medianMeanSeconds ?? null)}
      help={PATTERN_HELP}
    >
      {data && (
        <div className="space-y-2">
          <DataTable caption="Chronic and sporadic losses" columns={columns} rows={data.rows} getRowKey={(r) => r.key ?? '-'} density="compact" />
          {data.truncated && <p className="text-xs text-muted-foreground">Showing the 100 causes with the most downtime.</p>}
        </div>
      )}
    </AnalyticsCard>
  );
}
