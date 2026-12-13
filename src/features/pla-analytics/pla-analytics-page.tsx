import { lazy, Suspense, useCallback, type ComponentProps, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { Skeleton } from '@/components/ui/skeleton';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { unitsLabel } from './model/links';
import { legacyPlaPath, PLA_PAGES, type PlaView } from '@/features/analysis-navigation/analysis-pages';
import { DataState } from '@/features/ux-kit/data-state';
import { Page } from '@/features/ux-kit/page-layout';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { PlaHeaderFilters } from './components/pla-header-filters';
import { AnalyticsHeader } from './components/analytics-header';
import { useReportScope, type ReportScopeState } from './reports/use-report-scope';
import { useHeaderUnitSync } from './hooks/use-header-unit-sync';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import { DeclaredUnavailable } from './components/declared-unavailable';
import { isCapacityBasedPage, waitsForAccountingMode } from './model/declared-access';
import { ReportChrome } from './components/report-chrome';
import { ViewPicker } from './components/view-picker';
import { CapacityAsOfField } from './capacity-gap/capacity-as-of-field';
import { ViewRow } from './components/view-row';
import { useViewSlots, ViewSlotsContext } from './components/view-slots-context';
import { pageViewsOf, type PageViews } from './model/page-views';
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

/** F11 (5.8): the loss tree, loss value and capacity gap keep only the chosen products' rows; other pages take no product. */
function takesProducts(view: PlaView, quantifiedLosses: boolean, unavailable: boolean): boolean {
  if (unavailable) return false;
  return quantifiedLosses || view === 'valuation' || view === 'capacity';
}

/**
 * Which filters a PLA page gets: the shared ones, except on an unavailable page, which gets none; the ledger where the
 * figures are quantities of one basis; the revision except on the loss records and the capacity gap (approved master
 * data, no revision).
 */
function bandOf(view: PlaView, breakdown: string | null, isDeclared: boolean) {
  const unavailable = isDeclared && isCapacityBasedPage(view);
  const quantifiedLosses = view === 'losses' && breakdown !== 'loss-events' && breakdown !== 'repeat-causes';
  return {
    unavailable,
    banded: !unavailable,
    showLedger: !isDeclared && (view === 'overview' || quantifiedLosses || view === 'valuation'),
    showApproved: view !== 'capacity' && !(view === 'losses' && breakdown === 'loss-events'),
    showProducts: takesProducts(view, quantifiedLosses, unavailable),
  };
}

/**
 * A page whose content depends on the accounting mode (capacity-based pages, Trends) shows its title and a skeleton until
 * the scope's mode is known (page 4 ruling 2, page 5 ruling 14; one unit: its own mode, F10): no OEE card, view or
 * request appears on a declared unit.
 */
function AccountingModeGate({ view }: { view: PlaView }) {
  // the header window (owner P01 D2), drafts included by default on PLA pages; a picked range overrides it here
  const scopeState = useReportScope(undefined, false);
  const { change } = scopeState;
  useHeaderUnitSync(scopeState.scope.unitIds.length > 0, useCallback((unitIds: string[]) => change({ unitIds }), [change]));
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

/** The page's row of views; one view is no choice, so no row (a declared plant's Trends) and the filters stay top right. */
function viewRowOf(views: PageViews | undefined, label: string): ReactNode {
  if (!views || views.options.length < 2) return null;
  return <ViewRow param={views.param} options={views.options} reset={views.reset} label={`${label} views`} />;
}

/**
 * The page head (owner 13 Dec 2026): no page tabs (the sidebar lists the pages), no exports or report links (Reports
 * exports); the filters top right, or, on a page of views, the eyebrow and title with the views top right and ONE filter
 * row under them, left aligned, holding the view's own fields and action (round 2).
 */
function PlaPageHead({ title, viewRow, filters }: { title: string; viewRow: ReactNode; filters: ReactNode }) {
  if (!viewRow) return <AnalyticsHeader title={title} actions={filters} />;
  return (
    <div className="space-y-2">
      <AnalyticsHeader title={title} actions={viewRow} />
      {filters}
    </div>
  );
}

/**
 * The page's own header fields: the capacity gap's As of (it reads rates at one instant, never the window, so no dates
 * chip), else the view's picker.
 */
function pageFieldsOf(view: PlaView, picker: Omit<ComponentProps<typeof ViewPicker>, 'view'>, custom: boolean): { picker: ReactNode; custom: boolean } {
  if (view === 'capacity') return { picker: <CapacityAsOfField />, custom: false };
  return { picker: <ViewPicker view={view} {...picker} />, custom };
}

/**
 * The PLA pages share the owner's page pattern (11 Nov 2026): eyebrow and title, the tab row, the band (scope, and the
 * export or exit at its far end), the page's content in the Reports look (`ReportChrome`: report cards and tables,
 * one "Provisional" badge where drafts can show).
 */
interface PlaAnalyticsScreenProps {
  view: PlaView;
  scopeState: ReportScopeState;
  isDeclared: boolean;
}

function PlaAnalyticsScreen({ view, scopeState, isDeclared }: PlaAnalyticsScreenProps) {
  const { scope: urlScope, change, custom, clearCustom } = scopeState;
  const [params] = useLatestSearchParams();
  const env = useEventHubEnv();
  const { canViewMoney } = useCapabilities();
  const page = PLA_PAGES.find((entry) => entry.key === view) ?? PLA_PAGES[0];
  const Content = PAGES[view];
  const { unavailable, banded, showLedger, showApproved, showProducts } = bandOf(view, params.get('breakdown'), isDeclared);
  // a page without the product field never filters by a product the URL still carries (no hidden filter)
  const scope = showProducts ? urlScope : { ...urlScope, productIds: [] };
  const viewRow = viewRowOf(pageViewsOf(view, { canViewMoney, isDeclared }), page.label);
  const slots = useViewSlots();
  const row = viewRow && banded ? slots : undefined;
  const fields = pageFieldsOf(view, { scope, onChange: change }, custom);
  const filters = banded ? <PlaHeaderFilters scope={scope} onChange={change} custom={fields.custom} onClearCustom={clearCustom} picker={fields.picker} showLedger={showLedger} showApproved={showApproved} showProducts={showProducts} row={row} /> : null;
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="pla-analytics-v2" data-view={view}>
        <PlaPageHead title={page.label} viewRow={viewRow} filters={filters} />
        <ViewSlotsContext.Provider value={row ? row.targets : null}>
          <AnalysisSnapshotContext.Provider value={view === 'overview' ? null : { scopeLabel: `${unitsLabel(scope.unitIds, env.unitName)} · ${scope.windowLabel}`, timezone: env.timezone, timezoneIsFallback: env.timezoneIsFallback }}>
            <ReportChrome approvedOnly={scope.approvedOnly} ownEmpty>
              {/* an unavailable page has no filters: the short not-available note alone */}
              {unavailable ? <DeclaredUnavailable unitScope={scope.unitIds.length === 1} /> : <Suspense fallback={<Skeleton className="h-64 w-full" />}><Content scope={scope} onChange={change} /></Suspense>}
            </ReportChrome>
          </AnalysisSnapshotContext.Provider>
        </ViewSlotsContext.Provider>
      </div>
    </Page>
  );
}
