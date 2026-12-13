import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ReliabilityReportView, ReliabilityRowView } from '@/api/v2/types/reports';
import { useReliabilityReport } from '@/api/v2/queries/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataTable } from '@/features/ux-kit/data-table';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { DigitSystem } from '@/lib/dates';
import { reportBase, type DowntimeFilters } from '../model/downtime-filters';
import { stopRecordsHref } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { mtbfExample, reliabilityHelp } from '../model/reliability-help';
import { reliabilityNotices } from '../model/reliability-notices';
import { ReliabilityCards } from './reliability-cards';
import { reliabilityColumns } from './reliability-columns';
import { ReportCard, ReportMeta } from './report-card';

/** Calculated periods but no unit row: the words the framed card said before (the split head has no report look). */
const NO_ROWS = 'No data for these dates';

type ReliabilityResponse = AnalyticsResponse<ReliabilityReportView>;

interface UnitsTableProps {
  rows: readonly ReliabilityRowView[];
  filters: DowntimeFilters;
  unitName: (id: string) => string;
  digits: DigitSystem;
}

/** Several units: the global table, one row per unit; the whole row opens that unit's stops (Stops › Stop records). */
function UnitsTable({ rows, filters, unitName, digits }: UnitsTableProps) {
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  return (
    <DataTable
      caption="Reliability by unit"
      columns={reliabilityColumns(unitName, digits, wide)}
      rows={rows}
      getRowKey={(row) => row.unitId}
      pager="none"
      scrollable={wide}
      density="compact"
      onRowClick={(row) => navigate(stopRecordsHref(filters, { unitIds: [row.unitId] }))}
      rowLabel={(row) => `Stop records of ${unitName(row.unitId)}`}
    />
  );
}

/**
 * The head's badges: the one unit's name when the card shows its KPI cards, then Provisional / Approved — none over a
 * window with nothing calculated (absence is not health, page 13); undefined when neither applies.
 */
function headBadges(response: ReliabilityResponse | undefined, approvedOnly: boolean, unit: string | null): ReactNode {
  const meta = response && response.coverage.ratio !== 0 ? <ReportMeta response={response} approvedOnly={approvedOnly} withInfo={false} /> : null;
  if (!unit && !meta) return undefined;
  return (
    <>
      {unit && <StatusBadge tone="neutral" data-testid="reliability-unit">{unit}</StatusBadge>}
      {meta}
    </>
  );
}

/**
 * Reliability per unit (KPI07 / KPI08, D13; owner 13 Dec 2026): MTBF = exposure ÷ failures from the server with its
 * exposure beside it; mean active repair time (work-order evidence) and mean time to restore production (the full
 * outage) side by side. One unit: KPI cards, the unit named as the head's label; several: the table. The slim head holds
 * the status badge, the formulas behind "?" and every notice behind ONE "!". Nothing is added up here: no total row.
 */
export function ReliabilityCard({ filters }: { filters: DowntimeFilters }) {
  const env = useEventHubEnv();
  const { digits, number } = useNumberFormat();
  const query = useReliabilityReport(reportBase(filters), env.timezone);
  const response = query.data;
  const rows = response?.data.units ?? [];
  const definition = response?.data.failureDefinition;
  const single = rows.length === 1 ? rows[0] : null;
  const status = headBadges(response, filters.approvedOnly, single ? env.unitName(single.unitId) : null);
  return (
    <ReportCard
      title="Reliability by unit"
      titleHidden
      testId="reliability"
      query={query}
      response={response}
      status={status}
      approvedOnly={filters.approvedOnly}
      isEmpty={rows.length === 0}
      emptyText={noPeriodText(response, NO_ROWS)}
      help={reliabilityHelp({ definition, example: mtbfExample(rows, env.unitName, digits) })}
      notices={reliabilityNotices({ response, filters, digits, count: number })}
      splitHead
    >
      {single ? <ReliabilityCards row={single} definition={definition} digits={digits} /> : <UnitsTable rows={rows} filters={filters} unitName={env.unitName} digits={digits} />}
    </ReportCard>
  );
}
