import { useNavigate } from 'react-router-dom';
import { useChronicSporadic } from '@/api/v2/queries/ops-reports';
import type { ChronicRowView, Quadrant } from '@/api/v2/types/ops-reports';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';
import { assetStopsDrill, reasonStopsDrill, stopsToCodeDrill } from '@/features/pla-analytics/reports/report-drill';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { useChronicGroup, type ChronicGroup } from '@/features/pla-analytics/reports/use-report-own-params';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { NumberText } from '@/features/ux-kit/number-text';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ReportExportBar } from '../components/report-export-bar';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

/** Each pattern in words: a classification, not a state (page 40 ruling 12). */
const QUADRANT_LABELS: Readonly<Record<Quadrant, string>> = { chronic: 'Chronic', sporadic: 'Sporadic', major: 'Major', minor: 'Minor' };

/** Where a cause leads (page 40 ruling 15): its stops, the stops still to code, or nowhere for a missing asset. */
function causeLink(row: ChronicRowView, groupBy: ChronicGroup, scope: AnalyticsScope): string | null {
  if (row.key) return groupBy === 'asset' ? assetStopsDrill(scope, row.key) : reasonStopsDrill(scope, row.key);
  return groupBy === 'reason' ? stopsToCodeDrill(scope) : null;
}

function causeName(row: ChronicRowView, groupBy: ChronicGroup): string {
  return row.label ?? (row.key ? 'Unknown' : groupBy === 'asset' ? 'No asset recorded' : 'Not coded');
}

function columnsOf(groupBy: ChronicGroup): Array<DataTableColumn<ChronicRowView>> {
  return [
    {
      id: 'name',
      header: 'Cause',
      cell: (r) => (
        <span data-testid="chronic-row" data-quadrant={r.quadrant ?? ''}>
          {causeName(r, groupBy)}
        </span>
      ),
    },
    { id: 'stops', header: 'Stops', align: 'right', cell: (r) => <NumberText value={r.stops} /> },
    { id: 'seconds', header: 'Downtime', align: 'right', nowrap: true, cell: (r) => <DurationText seconds={r.seconds} /> },
    { id: 'mean', header: 'Mean stop', align: 'right', nowrap: true, cell: (r) => (r.meanSeconds === null ? '—' : <DurationText seconds={r.meanSeconds} />) },
    { id: 'quadrant', header: 'Pattern', cell: (r) => (r.quadrant ? <StatusBadge tone="neutral" data-testid="chronic-pattern">{QUADRANT_LABELS[r.quadrant]}</StatusBadge> : 'Not classified') },
  ];
}

/** The card's "?" (owner P01 D4): where each pattern is cut, with the medians of these dates when the server gives them. */
function patternHelp(stops: string | null, mean: string | null): CardHelpContent {
  const help = ruleHelpOf(OPS_REPORT_HELP.chronic);
  if (stops === null || mean === null) return help;
  const medians = (
    <span data-testid="chronic-medians">
      Medians: <NumberText value={stops} fractionDigits={1} /> stops · mean stop <DurationText seconds={mean} />
    </span>
  );
  return { ...help, sections: help.sections.map((section) => (section.heading === 'Formula' ? { ...section, lines: [...(section.lines ?? []), medians] } : section)) };
}

/**
 * Chronic vs sporadic losses (R7, production engineer): unplanned stops per reason or asset by frequency and
 * mean length, each placed against the medians of the chosen dates — chronic losses call for a systematic
 * fix, sporadic ones for prevention of the failure mode. The grouping is the band's (`?groupBy=`, page 40 ruling 4); a
 * row opens its stops (ruling 15, owner P01), and a cut list says so in the card's "!".
 */
export function ChronicSporadicReport({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const navigate = useNavigate();
  const { groupBy } = useChronicGroup();
  const query = useChronicSporadic({ ...scopeBase(scope), groupBy }, env.timezone);
  const data = query.data?.data;
  const columns = useReportColumns(columnsOf(groupBy));
  const open = (row: ChronicRowView) => {
    const to = causeLink(row, groupBy, scope);
    if (to) navigate(to);
  };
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
      help={patternHelp(data?.medianStops ?? null, data?.medianMeanSeconds ?? null)}
      titleAside={data?.truncated ? <WarnGlyph text="Showing the 100 causes with the most downtime." testId="chronic-truncated" /> : undefined}
    >
      {data && <DataTable caption="Chronic and sporadic losses" columns={columns} rows={data.rows} getRowKey={(r) => r.key ?? '-'} onRowClick={open} rowLabel={(r) => `Open the stops of ${causeName(r, groupBy)}`} density="compact" />}
    </AnalyticsCard>
  );
}
