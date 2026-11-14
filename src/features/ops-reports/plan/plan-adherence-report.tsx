import { usePlanAdherence } from '@/api/v2/queries/ops-reports';
import type { PlanAdherenceRowView } from '@/api/v2/types/ops-reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { shareText } from '@/features/pla-analytics/model/display';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { NumberText } from '@/features/ux-kit/number-text';
import { PrimeYieldTrend } from '../quality/prime-yield-trend';
import { ReportExportBar } from '../components/report-export-bar';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

const share = (value: string | null) => <LocalizedNumber text={shareText(value)} />;

const COLUMNS: Array<DataTableColumn<PlanAdherenceRowView>> = [
  {
    id: 'product',
    header: 'Product',
    cell: (r) => (
      <span data-testid="adherence-row">
        {r.productCode ?? 'Not recorded'}
        {r.uom && <span className="ml-1 text-xs text-muted-foreground">({r.uom})</span>}
      </span>
    ),
  },
  { id: 'planned', header: 'Planned days', align: 'right', cell: (r) => <NumberText value={r.plannedDays} /> },
  { id: 'ran', header: 'Ran as planned', align: 'right', cell: (r) => <NumberText value={r.ranAsPlannedDays} /> },
  { id: 'missed', header: 'Planned, not run', align: 'right', cell: (r) => <NumberText value={r.missedDays} /> },
  { id: 'unplanned', header: 'Run without plan', align: 'right', cell: (r) => <NumberText value={r.unplannedDays} /> },
  { id: 'target', header: 'Plan', align: 'right', nowrap: true, cell: (r) => <NumberText value={r.target} fractionDigits={1} /> },
  { id: 'actual', header: 'Actual', align: 'right', nowrap: true, cell: (r) => <NumberText value={r.actual} fractionDigits={1} /> },
  { id: 'attainment', header: 'Attainment', align: 'right', nowrap: true, cell: (r) => share(r.attainment) },
  { id: 'volume', header: 'Volume adherence', align: 'right', nowrap: true, cell: (r) => share(r.volumeAdherence) },
  { id: 'days', header: 'Day adherence', align: 'right', nowrap: true, cell: (r) => share(r.dayAdherence) },
];

/**
 * Plan adherence by grade (R11, planner, plant manager): did each planned grade run on its planned days and
 * how much of the plan it met — attainment, volume adherence (a day's overproduction never makes up for
 * another day) and day adherence — then the daily output per grade.
 */
export function PlanAdherenceReport({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = usePlanAdherence(scopeBase(scope), env.timezone);
  const rows = query.data?.data.rows ?? [];
  const columns = useReportColumns(COLUMNS);
  return (
    <div className="space-y-4" data-testid="plan-adherence">
      <ReportExportBar kind="plan" query={scopeBase(scope)} timezone={env.timezone} />
      <AnalyticsCard
        title="Plan adherence by grade"
        testId="plan-adherence-table"
        query={query}
        response={query.data}
        approvedOnly={scope.approvedOnly}
        isEmpty={query.data !== undefined && rows.length === 0}
        emptyText="No production periods start on these dates."
        info={OPS_REPORT_HELP.planAdherence.shows}
        help={ruleHelpOf(OPS_REPORT_HELP.planAdherence)}
      >
        <DataTable caption="Plan adherence by grade" columns={columns} rows={rows} getRowKey={(r) => `${r.productId ?? '-'}|${r.uom ?? '-'}`} density="compact" />
      </AnalyticsCard>
      <PrimeYieldTrend scope={scope} />
    </div>
  );
}
