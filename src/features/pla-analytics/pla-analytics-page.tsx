import { lazy, Suspense } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { Skeleton } from '@/components/ui/skeleton';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { unitsLabel } from './model/links';
import { AnalysisPageNav } from '@/features/analysis-navigation/analysis-page-nav';
import { legacyPlaPath, PLA_PAGES, type PlaView } from '@/features/analysis-navigation/analysis-pages';
import { DataState } from '@/features/ux-kit/data-state';
import { Page } from '@/features/ux-kit/page-layout';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { AnalyticsFilters } from './components/analytics-filters';
import { AnalyticsHeader } from './components/analytics-header';
import { useAnalyticsScope, type AnalyticsScopeState } from './hooks/use-analytics-scope';
import { useHeaderUnitStart } from './hooks/use-header-unit-start';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { plaPagesFor } from './model/money-access';
import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import { DeclaredUnavailable } from './components/declared-unavailable';
import { declaredPagesFor, isCapacityBasedPage, waitsForAccountingMode } from './model/declared-access';
import { ReportChrome } from './components/report-chrome';
import { ViewPicker } from './components/view-picker';
import { ScopeActions } from './components/scope-actions';
import { PlaFootStrip } from './components/pla-foot-strip';
import { ViewRow } from './components/view-row';
import { pageViewsOf } from './model/page-views';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const PAGES = {
  overview: lazy(() => import('./tabs/waterfall-tab').then((module) => ({ default: module.WaterfallTab }))),
  statement: lazy(() => import('./statement/statement-page').then((module) => ({ default: module.StatementPage }))),
  losses: lazy(() => import('./tabs/losses-tab').then((module) => ({ default: module.LossesTab }))),
  trends: lazy(() => import('./tabs/trends-tab').then((module) => ({ default: module.TrendsTab }))),
  reconciliation: lazy(() => import('./tabs/reconciliation-view').then((module) => ({ default: module.ReconciliationView }))),
  oee: lazy(() => import('./tabs/oee-tab').then((module) => ({ default: module.OeeTab }))),
  valuation: lazy(() => import('./pages/valuation-page').then((module) => ({ default: module.LossValuationPage }))),
  capacity: lazy(() => import('./capacity-gap/capacity-gap-page').then((module) => ({ default: module.CapacityGapPage }))),
};

export function PlaAnalyticsPage() {
  const tenantId = useV2TenantId();
  const location = useLocation();
  const view = PLA_PAGES.find((page) => page.path === location.pathname)?.key ?? 'overview';
  const [params] = useLatestSearchParams();
  const tab = params.get('tab');
  const anchor = location.hash.slice(1);
  const legacy = view === 'overview' ? legacyPlaPath(tab ?? ({ opportunities: 'losses', 'repeat-causes': 'losses', 'loss-events': 'losses', quality: 'reconciliation' } as Record<string, string>)[anchor] ?? null) : null;
  if (legacy) {
    const next = new URLSearchParams(params);
    next.delete('tab');
    const detail = ['opportunities', 'repeat-causes', 'loss-events'].includes(anchor) ? anchor : tab;
    if (detail && ['opportunities', 'repeat-causes', 'loss-events'].includes(detail)) next.set('breakdown', detail);
    if (anchor === 'quality' || tab === 'quality') next.set('inspection', 'quality');
    return <Navigate to={{ pathname: legacy, search: `?${next}` }} replace />;
  }
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to analyse its production losses." />;
  return <EventHubEnvProvider tenantId={tenantId}><AccountingModeGate view={view} /></EventHubEnvProvider>;
}

/** F11 (5.8): the loss tree and loss value keep only the chosen products' lines; other pages take no product. */
function takesProducts(view: PlaView, quantifiedLosses: boolean, unavailable: boolean): boolean {
  if (unavailable) return false;
  return quantifiedLosses || view === 'valuation';
}

/**
 * Which band a PLA page gets: the shared one, except on the capacity gap, which draws its own (units, products, as of
 * and the exit; page 8 ruling 2), and on an unavailable page, which gets none; the ledger where the figures are
 * quantities of one basis; the revision except on the loss records.
 */
function bandOf(view: PlaView, breakdown: string | null, isDeclared: boolean) {
  const unavailable = isDeclared && isCapacityBasedPage(view);
  const quantifiedLosses = view === 'losses' && breakdown !== 'loss-events' && breakdown !== 'repeat-causes';
  return {
    unavailable,
    banded: view !== 'capacity' && !unavailable,
    showLedger: !isDeclared && (view === 'overview' || quantifiedLosses || view === 'valuation'),
    showApproved: !(view === 'losses' && breakdown === 'loss-events'),
    showProducts: takesProducts(view, quantifiedLosses, unavailable),
  };
}

/**
 * A page whose content depends on the accounting mode (capacity-based pages, Trends) shows its title and a skeleton until
 * the scope's mode is known (page 4 ruling 2, page 5 ruling 14; one unit: its own mode, F10): no OEE card, view or
 * request appears on a declared unit.
 */
function AccountingModeGate({ view }: { view: PlaView }) {
  const scopeState = useAnalyticsScope(useHeaderUnitStart());
  const mode = useScopeDeclared(scopeState.scope.unitIds);
  if (!mode.isLoading || !waitsForAccountingMode(view)) return <PlaAnalyticsScreen view={view} scopeState={scopeState} isDeclared={mode.declared} />;
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="pla-analytics-v2" data-view={view}>
        <AnalyticsHeader title={PLA_PAGES.find((entry) => entry.key === view)?.label ?? ''} />
        <Skeleton className="h-64 w-full" data-testid="pla-mode-loading" />
      </div>
    </Page>
  );
}

/**
 * The PLA pages share the owner's page pattern (11 Nov 2026): eyebrow and title, the tab row, the band (scope, and the
 * export or exit at its far end), the page's content in the Reports look (`ReportChrome`: report cards and tables,
 * one "Provisional" badge where drafts can show), and the foot strip with the window and the next tab.
 */
interface PlaAnalyticsScreenProps {
  view: PlaView;
  scopeState: AnalyticsScopeState;
  isDeclared: boolean;
}

function PlaAnalyticsScreen({ view, scopeState, isDeclared }: PlaAnalyticsScreenProps) {
  const { scope: urlScope, change } = scopeState;
  const [params] = useLatestSearchParams();
  const env = useEventHubEnv();
  const { canViewMoney } = useCapabilities();
  const page = PLA_PAGES.find((entry) => entry.key === view) ?? PLA_PAGES[0];
  const Content = PAGES[view];
  const { unavailable, banded, showLedger, showApproved, showProducts } = bandOf(view, params.get('breakdown'), isDeclared);
  // a page without the product field never filters by a product the URL still carries (no hidden filter)
  const scope = showProducts ? urlScope : { ...urlScope, productIds: [] };
  const tabs = declaredPagesFor(plaPagesFor(PLA_PAGES, canViewMoney), isDeclared, view);
  // a declared OEE page keeps the frame: its tab selected and "Next: …" while a tab follows (owner D16)
  const footed = banded || (unavailable && tabs.findIndex((entry) => entry.key === view) < tabs.length - 1);
  const views = pageViewsOf(view, { canViewMoney, isDeclared });
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="pla-analytics-v2" data-view={view}>
        <AnalyticsHeader title={page.label} />
        <AnalysisPageNav label="Production loss analysis pages" pages={tabs} />
        {views && <ViewRow param={views.param} options={views.options} reset={views.reset} label={`${page.label} views`} />}
        {/* the capacity gap draws its own band (units, products, as of and the exit): no window or ledger */}
        {banded && <AnalyticsFilters scope={scope} onChange={change} picker={<ViewPicker view={view} scope={scope} onChange={change} />} showLedger={showLedger} showApproved={showApproved} showProducts={showProducts} end={<ScopeActions scope={scope} view={view} />} />}
        <AnalysisSnapshotContext.Provider value={view === 'overview' ? null : { scopeLabel: `${unitsLabel(scope.unitIds, env.unitName)} · ${scope.windowLabel}`, timezone: env.timezone, timezoneIsFallback: env.timezoneIsFallback }}>
          <ReportChrome approvedOnly={scope.approvedOnly} ownEmpty>
            {/* an unavailable page has no band: its exit sits at the end of the note's row (UI review X11) */}
            {unavailable ? <DeclaredUnavailable end={<ScopeActions scope={scope} view={view} />} unitScope={scope.unitIds.length === 1} /> : <Suspense fallback={<Skeleton className="h-64 w-full" />}><Content scope={scope} onChange={change} /></Suspense>}
          </ReportChrome>
        </AnalysisSnapshotContext.Provider>
        {footed && <PlaFootStrip scope={scope} timeZone={env.timezone} pages={tabs} views={views} withWindow={!unavailable} />}
      </div>
    </Page>
  );
}
