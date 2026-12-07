import { useMonthClose } from '@/api/v2/queries/month-close';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { monthLabelOf } from '@/features/month-close/model/month-label';
import { useCalendarPreference } from '@/lib/dates';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { EconomicBreakdownCard } from '@/features/pla-analytics/reports/economic-breakdown-card';
import { LossValueCard } from '@/features/pla-analytics/reports/loss-value-card';
import { WaterfallTab } from '@/features/pla-analytics/tabs/waterfall-tab';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { LossBreakdownCards } from '../components/loss-breakdown-cards';
import { ReportExportBar } from '../components/report-export-bar';
import { monthDays } from '../model/month-window';
import { usePlantDaysWindow } from '@/features/ux-kit/use-plant-days-window';
import { MonthStatusCard } from './month-status-card';
import { RestatementsCard } from './restatements-card';
import { useDeclaredCapacity } from '@/features/pla-analytics/reports/use-declared-capacity';
import { PLA_REPORT_HELP, ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { useStatementMonth } from '@/features/pla-analytics/reports/use-report-own-params';

function StatementBody({ view, scope }: { view: MonthCloseView; scope: AnalyticsScope }) {
  const { canViewMoney } = useCapabilities();
  // a declared plant computes no capacity: the waterfall reads the plan ledger, as PLA overview (owner D22, page 40 Ask 1)
  const { declared, loading } = useDeclaredCapacity();
  return (
    <div className="space-y-4">
      <MonthStatusCard view={view} />
      {!loading && <WaterfallTab scope={{ ...scope, ledger: declared ? 'plan' : 'capacity' }} />}
      <LossBreakdownCards scope={scope} groupBy="kind" title="Losses by category" testId="statement-categories" />
      <LossBreakdownCards scope={scope} groupBy="reason" limit={10} title="Top 10 losses" testId="statement-reasons" />
      {canViewMoney && <LossValueCard scope={{ ...scope, ledger: 'plan' }} info={PLA_REPORT_HELP.lossValue.shows} help={ruleHelpOf(PLA_REPORT_HELP.lossValue)} />}
      {canViewMoney && <EconomicBreakdownCard scope={scope} info={PLA_REPORT_HELP.economicBreakdown.shows} help={ruleHelpOf(PLA_REPORT_HELP.economicBreakdown)} />}
      <RestatementsCard scope={scope} />
    </div>
  );
}

/**
 * Monthly loss accounting statement (R3, production accountant, finance, plant manager): one financial
 * month of the chosen units — certification state, the waterfall from capacity to good output, losses by
 * category and reason in quantity and value, unvalued lines (in the value cards) and restatements.
 * Exported as a designed PDF or a workbook. The month is the band's (`?month=`, page 40 ruling 4).
 */
export function MonthlyStatement({ scope }: { scope: AnalyticsScope; dayStart: string }) {
  const env = useEventHubEnv();
  const { month } = useStatementMonth();
  const query = useMonthClose(month);
  const view = query.data;
  const span = usePlantDaysWindow(view ? monthDays(view) : null);
  const pref = useCalendarPreference();
  return (
    <div className="space-y-4" data-testid="monthly-statement">
      <ReportExportBar kind="monthly" query={view && span ? { ...scopeBase({ ...scope, ...span }), month: view.monthKey } : null} timezone={env.timezone} />
      <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
        {view && span && <StatementBody view={view} scope={{ ...scope, ...span, windowLabel: monthLabelOf(view.monthKey, view.calendar, pref.digits) }} />}
      </DataState>
    </div>
  );
}
