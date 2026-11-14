import { useRateLoss } from '@/api/v2/queries/ops-reports';
import type { RateLossMonthView } from '@/api/v2/types/ops-reports';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { monthLabelOf } from '@/features/month-close/model/month-label';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { kpiText } from '@/features/pla-analytics/model/display';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { anyProvisional, ProvisionalMark } from '@/features/ux-kit/report-look';
import { useCalendarPreference } from '@/lib/dates';
import { LossBreakdownCards } from '../components/loss-breakdown-cards';
import { ReportExportBar } from '../components/report-export-bar';
import { CapacityUnavailableNote } from '@/features/pla-analytics/reports/declared-capacity';
import { useDeclaredCapacity } from '@/features/pla-analytics/reports/use-declared-capacity';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

const seconds = (view: KpiAggregateView) => (view.value === null ? '—' : <DurationText seconds={view.value} />);

function RateLossTrend({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const query = useRateLoss(scopeBase(scope), env.timezone);
  const data = query.data?.data;
  // the Performance column stands on the sustained rate: it leaves on a declared plant (owner D22, page 40 Ask 1)
  const { declared } = useDeclaredCapacity();
  const all: Array<DataTableColumn<RateLossMonthView>> = [
    { id: 'month', header: 'Month', cell: (m) => <span data-testid="rate-loss-month">{monthLabelOf(m.month, pref.calendar, pref.digits)}<ProvisionalMark when={anyProvisional([m.equivalentDowntime, m.performance])} /></span> },
    { id: 'equivalent', header: 'Equivalent downtime', align: 'right', nowrap: true, cell: (m) => seconds(m.equivalentDowntime) },
    { id: 'performance', header: 'Performance', align: 'right', nowrap: true, cell: (m) => <LocalizedNumber text={kpiText(m.performance, pref.digits)} /> },
  ];
  const columns = declared ? all.filter((column) => column.id !== 'performance') : all;
  return (
    <AnalyticsCard title="Running below rate, by month" testId="rate-loss-trend" query={query} response={query.data} approvedOnly={scope.approvedOnly} isEmpty={data !== undefined && data.months.length === 0} emptyText="No calculated periods on these dates." info={OPS_REPORT_HELP.rateLoss.shows} help={ruleHelpOf(OPS_REPORT_HELP.rateLoss)} provisionalRows>
      {data && (
        <div className="space-y-2">
          <DataTable caption="Running below rate, by month" columns={columns} rows={data.months} getRowKey={(m) => m.month} density="compact" />
          <p className="text-sm font-medium" data-testid="rate-loss-total">
            Total: {seconds(data.total.equivalentDowntime)} equivalent downtime
            {!declared && (
              <>
                {' · performance '}
                <LocalizedNumber text={kpiText(data.total.performance, pref.digits)} />
              </>
            )}
            <ProvisionalMark when={anyProvisional([data.total.equivalentDowntime, data.total.performance])} />
          </p>
          {declared && <CapacityUnavailableNote columns="Performance" />}
        </div>
      )}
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
