import { useMonthlyScorecard } from '@/api/v2/queries/ops-reports';
import type { ScorecardMonthView } from '@/api/v2/types/ops-reports';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { monthLabelOf } from '@/features/month-close/model/month-label';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { findKpi, kpiText, shareText } from '@/features/pla-analytics/model/display';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { formatCurrencyAmount } from '@/features/display-currency/money-format';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { anyProvisional, ProvisionalMark } from '@/features/ux-kit/report-look';
import { useCalendarPreference, type DigitSystem } from '@/lib/dates';
import { LossBreakdownCards } from '../components/loss-breakdown-cards';
import { twelveMonthDays } from '../model/month-to-date';
import { useDaysFrom } from '../use-days-from';
import { ReportExportBar } from '../components/report-export-bar';
import { CapacityUnavailableNote } from '@/features/pla-analytics/reports/declared-capacity';
import { useDeclaredCapacity } from '@/features/pla-analytics/reports/use-declared-capacity';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

/** The scorecard columns that stand on capacity: they leave on a declared plant (owner D22, page 40 Ask 1). */
const CAPACITY_COLUMNS: ReadonlySet<string> = new Set(['oee', 'availability', 'performance', 'quality', 'utilisation', 'lossShare']);

/** The money lost in the display currency (never another one, never converted), or why there is none. */
function moneyText(month: ScorecardMonthView, currency: string, digits: DigitSystem): string {
  const value = month.lossValue.find((v) => v.currency === currency);
  if (!value) return month.lossValue.length ? `Not reported in ${currency}` : 'Not valued';
  return value.amount === null ? 'Not fully valued' : formatCurrencyAmount(value.amount, currency, digits);
}

function useColumns(declared: boolean): Array<DataTableColumn<ScorecardMonthView>> {
  const { calendar, digits } = useCalendarPreference();
  const { currency } = useDisplayCurrency();
  const { canViewMoney } = useCapabilities();
  const kpi = (metric: string) => (m: ScorecardMonthView) => <LocalizedNumber text={kpiText(findKpi(m.oee, metric), digits)} />;
  const output = (field: 'utilisation' | 'lossShare' | 'planAttainment') => (m: ScorecardMonthView) => <LocalizedNumber text={m.output.length === 1 ? shareText(m.output[0][field], digits) : m.output.length ? 'Several units of measure' : '—'} />;
  const columns: Array<DataTableColumn<ScorecardMonthView>> = [
    { id: 'month', header: 'Month', nowrap: true, cell: (m) => <span data-testid="scorecard-month">{monthLabelOf(m.month, calendar, digits)}<ProvisionalMark when={anyProvisional(m.oee)} /></span> },
    { id: 'oee', header: 'OEE', align: 'right', cell: kpi('oee') },
    { id: 'availability', header: 'Availability', align: 'right', cell: kpi('availability') },
    { id: 'performance', header: 'Performance', align: 'right', cell: kpi('performance') },
    { id: 'quality', header: 'Quality', align: 'right', cell: kpi('quality') },
    { id: 'utilisation', header: 'Utilisation', align: 'right', cell: output('utilisation') },
    { id: 'lossShare', header: 'Capacity lost', align: 'right', cell: output('lossShare') },
    { id: 'attainment', header: 'Plan attainment', align: 'right', cell: output('planAttainment') },
    ...(canViewMoney ? [{ id: 'money', header: 'Loss value', align: 'right' as const, nowrap: true, cell: (m: ScorecardMonthView) => moneyText(m, currency, digits) }] : []),
  ];
  return declared ? columns.filter((column) => !CAPACITY_COLUMNS.has(column.id)) : columns;
}

/** The card's basis line (page 40 ruling 4): the twelve months it covers, named by the last one ("Twelve months to Aban 1405"). */
function useTwelveMonthsBasis(data: { months: readonly ScorecardMonthView[] } | undefined): string | undefined {
  const { calendar, digits } = useCalendarPreference();
  const last = data?.months[data.months.length - 1]?.month;
  return last ? `Twelve months to ${monthLabelOf(last, calendar, digits)}` : undefined;
}

/**
 * Monthly executive scorecard (R12, plant manager, executives): twelve months of OEE and its components,
 * utilisation of capacity, the share of capacity lost, plan attainment and the money lost, then the three
 * largest loss themes of those months. Targets and budget comparisons wait for the targets decision (T1).
 */
export function MonthlyScorecardReport({ scope, dayStart }: { scope: AnalyticsScope; dayStart: string }) {
  const env = useEventHubEnv();
  const { declared } = useDeclaredCapacity();
  const columns = useReportColumns(useColumns(declared));
  const { calendar } = useCalendarPreference();
  const span = useDaysFrom(twelveMonthDays(scope, { dayStart, timeZone: env.timezone, calendar }), scope.to);
  const months = span ? { ...scope, ...span, windowLabel: '12 months' } : null;
  const query = useMonthlyScorecard(months ? scopeBase(months) : null, env.timezone);
  const data = query.data?.data;
  const basis = useTwelveMonthsBasis(data);
  return (
    <div className="space-y-4" data-testid="monthly-scorecard">
      <ReportExportBar kind="scorecard" query={months ? scopeBase(months) : null} timezone={env.timezone} />
      <AnalyticsCard title="Twelve-month scorecard" testId="scorecard-table" query={query} response={query.data} approvedOnly={scope.approvedOnly} isEmpty={data !== undefined && data.months.length === 0} emptyText="No calculated periods in these twelve months." info={OPS_REPORT_HELP.scorecard.shows} help={ruleHelpOf(OPS_REPORT_HELP.scorecard)} basis={basis} provisionalRows>
        {data && <DataTable caption="Twelve-month scorecard" columns={columns} rows={data.months} getRowKey={(m) => m.month} density="compact" />}
        {data && declared && <CapacityUnavailableNote columns="OEE, Availability, Performance, Quality, Utilisation and Capacity lost" />}
      </AnalyticsCard>
      {months && <LossBreakdownCards scope={months} groupBy="reason" limit={3} title="Top 3 loss themes, twelve months" testId="scorecard-themes" />}
    </div>
  );
}
