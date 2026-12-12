import { OPS_VIEWS, type OpsReportProps } from '@/features/ops-reports/ops-report-registry';
import { OpsReportView } from '@/features/ops-reports/ops-report-views';
import { ReportExportBar } from '@/features/ops-reports/components/report-export-bar';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { productFilterOf, scopeBase, type AnalyticsScope } from '../model/analytics-scope';
import { ReconciliationTab } from '../tabs/reconciliation-tab';
import { EconomicBreakdownCard } from './economic-breakdown-card';
import { LossValueCard } from './loss-value-card';
import { DowntimeReasonCard, OeeByDay } from './production-report';
import { ReportExports } from './report-exports';
import { PLA_REPORT_HELP, ruleHelpOf } from './report-help';

/**
 * The PDF and Excel export of the PLA reports without a body of their own (`production`, `reconciliation`, `value`):
 * published to the page header like every other report. The value export is money, so only readers who see money get it.
 */
function PlaReportExport({ view, scope }: { view: string; scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const { canViewMoney } = useCapabilities();
  if (view === 'value' && !canViewMoney) return null;
  const query = view === 'value' ? { ...scopeBase(scope), ...productFilterOf(scope), ledger: scope.ledger } : scopeBase(scope);
  return <ReportExportBar kind={view} query={query} timezone={env.timezone} />;
}

/** The shown report (`?view=`): only its cards mount, so only its queries run. */
export function ReportViewBody({ view, scope, dayStart }: OpsReportProps & { view: string }) {
  if (OPS_VIEWS.some((entry) => entry.key === view)) return <OpsReportView viewKey={view} scope={scope} dayStart={dayStart} />;
  if (view === 'exports') return <ReportExports scope={scope} />;
  return (
    <>
      <PlaReportExport view={view === 'reconciliation' || view === 'value' ? view : 'production'} scope={scope} />
      <PlaReportBody view={view} scope={scope} />
    </>
  );
}

function PlaReportBody({ view, scope }: { view: string; scope: AnalyticsScope }) {
  if (view === 'reconciliation') return <ReconciliationTab scope={scope} />;
  if (view === 'value') {
    return (
      <div className="space-y-4">
        <LossValueCard scope={scope} help={ruleHelpOf(PLA_REPORT_HELP.lossValue)} />
        <EconomicBreakdownCard scope={scope} help={ruleHelpOf(PLA_REPORT_HELP.economicBreakdown)} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <OeeByDay scope={scope} />
      <DowntimeReasonCard scope={scope} />
    </div>
  );
}
