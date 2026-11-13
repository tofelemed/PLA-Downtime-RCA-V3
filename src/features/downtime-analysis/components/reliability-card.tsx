import { useReliabilityReport } from '@/api/v2/queries/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { isIncomplete } from '@/features/pla-analytics/model/snapshot-basis';
import { DataTable } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference } from '@/lib/dates';
import { useSnapshotBasis } from '../hooks/use-snapshot-basis';
import { reportBase, type DowntimeFilters } from '../model/downtime-filters';
import { noPeriodText } from '../model/empty-text';
import { INCOMPLETE_EXTRA } from '../model/kpi-display';
import { mtbfExample, reliabilityHelp } from '../model/reliability-help';
import { reliabilityColumns } from './reliability-columns';
import { ReportCard } from './report-card';
import { SummaryNote } from './summary-note';

/**
 * Reliability per unit (KPI07 / KPI08, D13; page 17 rulings 4–10, 14–16, 20): MTBF = exposure ÷ failures from the
 * server, with its exposure on every row; mean active repair time (work-order evidence) and mean time to restore
 * production (the full outage) side by side. The title is for screen readers; one status badge (none while nothing is
 * calculated), one warning note and one help button holding the failure definition and every column's meaning.
 */
export function ReliabilityCard({ filters }: { filters: DowntimeFilters }) {
  const env = useEventHubEnv();
  const { digits } = useCalendarPreference();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const query = useReliabilityReport(reportBase(filters), env.timezone);
  const response = query.data;
  const rows = response?.data.units ?? [];
  const basis = useSnapshotBasis(response, filters.approvedOnly);
  const help = reliabilityHelp({
    definition: response?.data.failureDefinition,
    example: mtbfExample(rows, env.unitName, digits),
    basis,
    mttrNote: response?.dataQuality.notes?.[0] ?? null,
  });
  return (
    <ReportCard
      title="Reliability by unit"
      titleHidden
      testId="reliability"
      query={query}
      response={response}
      showMeta={response?.coverage.ratio !== 0}
      approvedOnly={filters.approvedOnly}
      sharedStatus
      isEmpty={rows.length === 0}
      emptyText={noPeriodText(response, undefined)}
      help={help}
    >
      <SummaryNote response={response} coverage={response?.data.dataCoverage} approvedOnly={filters.approvedOnly} calendarClause={isIncomplete(response) ? INCOMPLETE_EXTRA : null} />
      <DataTable caption="Reliability by unit" columns={reliabilityColumns(env.unitName, digits, wide)} rows={rows} getRowKey={(row) => row.unitId} pager="none" scrollable={wide} />
    </ReportCard>
  );
}
