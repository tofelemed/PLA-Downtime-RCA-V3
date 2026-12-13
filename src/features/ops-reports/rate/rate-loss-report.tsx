import { useRateLoss } from '@/api/v2/queries/ops-reports';
import type { RateLossMonthView, RateLossView } from '@/api/v2/types/ops-reports';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { monthLabelOf } from '@/features/month-close/model/month-label';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { ReadingsGlyph } from '@/features/pla-analytics/components/readings-note';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { kpiText } from '@/features/pla-analytics/model/display';
import { hasReadingsOee } from '@/features/pla-analytics/model/readings-note';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { anyProvisional, ProvisionalMark } from '@/features/ux-kit/report-look';
import { useCalendarPreference } from '@/lib/dates';
import { LossBreakdownCards } from '../components/loss-breakdown-cards';
import { ReportExportBar } from '../components/report-export-bar';
import { CapacityUnavailableGlyph } from '@/features/pla-analytics/reports/declared-capacity';
import { useDeclaredCapacity } from '@/features/pla-analytics/reports/use-declared-capacity';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

const seconds = (view: KpiAggregateView) => (view.value === null ? '—' : <DurationText seconds={view.value} />);

/** The server total as the table's footer row (owner P01: no line under the table), with its Provisional marker. */
function TotalRow({ total, withPerformance }: { total: RateLossView['total']; withPerformance: boolean }) {
  const { digits } = useCalendarPreference();
  return (
    <tr data-testid="rate-loss-total">
      <td className="px-2 py-1.5">
        Total
        <ProvisionalMark when={anyProvisional([total.equivalentDowntime, total.performance])} />
      </td>
      <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">{seconds(total.equivalentDowntime)}</td>
      {withPerformance && (
        <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
          <LocalizedNumber text={kpiText(total.performance, digits)} />
        </td>
      )}
    </tr>
  );
}

function useColumns(withPerformance: boolean): Array<DataTableColumn<RateLossMonthView>> {
  const pref = useCalendarPreference();
  const all: Array<DataTableColumn<RateLossMonthView>> = [
    { id: 'month', header: 'Month', cell: (m) => <span data-testid="rate-loss-month">{monthLabelOf(m.month, pref.calendar, pref.digits)}<ProvisionalMark when={anyProvisional([m.equivalentDowntime, m.performance])} /></span> },
    { id: 'equivalent', header: 'Equivalent downtime', align: 'right', nowrap: true, cell: (m) => seconds(m.equivalentDowntime) },
    { id: 'performance', header: 'Performance', align: 'right', nowrap: true, cell: (m) => <LocalizedNumber text={kpiText(m.performance, pref.digits)} /> },
  ];
  return withPerformance ? all : all.filter((column) => column.id !== 'performance');
}

/** The card's "!" glyphs: the readings basis of a declared unit, or the Performance column that left with its reason. */
function asideOf(data: RateLossView | undefined, withoutPerformance: boolean) {
  if (withoutPerformance) return <CapacityUnavailableGlyph columns="Performance" />;
  return hasReadingsOee(data) ? <ReadingsGlyph report={data} /> : undefined;
}

function RateLossTrend({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useRateLoss(scopeBase(scope), env.timezone);
  const data = query.data?.data;
  // a declared plant keeps Performance only when the server labels its OEE "from declared production" (owner decisions
  // 2026-12-08 and 2026-12-12; a declared unit's performance is then blank); otherwise it leaves, and the card's "!" says why
  const { declared } = useDeclaredCapacity();
  const withoutPerformance = declared && !hasReadingsOee(data);
  const columns = useColumns(!withoutPerformance);
  return (
    <AnalyticsCard title="Running below rate, by month" testId="rate-loss-trend" query={query} response={query.data} approvedOnly={scope.approvedOnly} isEmpty={data !== undefined && data.months.length === 0} emptyText="No calculated periods on these dates." help={ruleHelpOf(OPS_REPORT_HELP.rateLoss)} titleAside={asideOf(data, withoutPerformance)} provisionalRows>
      {data && <DataTable caption="Running below rate, by month" columns={columns} rows={data.months} getRowKey={(m) => m.month} density="compact" footer={<TotalRow total={data.total} withPerformance={!withoutPerformance} />} />}
    </AnalyticsCard>
  );
}

/**
 * Rate-loss analysis (R8, process engineer, plant manager): the hidden loss of running below the reference
 * rate — equivalent downtime and performance by month, and the performance loss by cause and by unit in
 * quantity and value.
 */
export function RateLossReport({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  return (
    <div className="space-y-4" data-testid="rate-loss-report">
      <ReportExportBar kind="rate" query={scopeBase(scope)} timezone={env.timezone} />
      <RateLossTrend scope={scope} />
      <LossBreakdownCards scope={scope} groupBy="reason" kinds={['performance']} limit={15} title="Rate loss by cause" testId="rate-loss-reasons" />
      <LossBreakdownCards scope={scope} groupBy="unit" kinds={['performance']} title="Rate loss by unit" testId="rate-loss-units" />
    </div>
  );
}
