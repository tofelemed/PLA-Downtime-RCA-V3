import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { NoPlanNotice } from './components/no-plan-notice';
import { PeriodDetail } from './components/period-detail';
import { usePeriodPageScope, type PeriodPageScope } from './hooks/use-period-page-scope';
import { usePeriodTitle } from './hooks/use-period-title';
import { isPeriodSection, periodPath, QUALITY_ONLY_SECTION } from './model/period-navigation';

/** The plan (or, without one, the period) while it loads or after it failed: every error offers Retry (page 10 ruling 7). */
function ScopeLoadState({ page }: { page: PeriodPageScope }) {
  return <DataState state={page.state === 'ready' ? 'empty' : page.state} error={page.query.error} onRetry={() => void page.query.refetch()} />;
}

interface Address {
  planId: string | null;
  periodId: string;
  section: string;
  canViewAnalysis: boolean;
}

/**
 * Where the address must go instead, in one step, or null: the period's own address when the route's plan is not its
 * plan (`ownPlanId`: a period with a plan at `/periods/:id`, a stored link under another plan or none), Reconciliation for
 * an unknown tab, Actuals & quality for an operator. On the own address with a valid tab it is null, so it cannot loop.
 */
function redirectOf({ planId, periodId, section, canViewAnalysis }: Address, ownPlanId: string | null | undefined): string | null {
  const plan = ownPlanId === undefined ? planId : ownPlanId;
  const valid = isPeriodSection(section) ? section : '';
  const tab = !canViewAnalysis && valid !== QUALITY_ONLY_SECTION ? QUALITY_ONLY_SECTION : valid;
  return plan === planId && tab === section ? null : periodPath(plan, periodId, tab);
}

/**
 * `/plans/:planId/periods/:periodId` — one period's accounting workspace as its own page (page 10): the eyebrow and
 * title, the band (period selector, steps, unit, revision and ledger, exits), the workflow strip, the period's facts
 * and the tabs. The browser tab keeps the period ("HDPE Extruder 1 — 29 Oct 2026 · Day"). A disposition writer without
 * the analysis screens (an operator) is sent to Actuals & quality, the one section they reach.
 *
 * `/periods/:periodId` (owner, 8 Dec 2026) renders the same page for a period without a plan (a declared day whose
 * target comes from the OT feed), with an info note at the top saying so. Either route sends a period to its own address
 * when the route's plan is not its plan (query, hash and navigation state kept), so each period has one address.
 */
export function PeriodPage() {
  const params = useParams();
  const planId = params.planId ?? null;
  const periodId = params.periodId ?? '';
  const section = params['*'] ?? '';
  const location = useLocation();
  const { canViewAnalysis } = useCapabilities();
  const page = usePeriodPageScope(planId, periodId);
  useDocumentTitle(usePeriodTitle(periodId || null, page.unitName, 'Production period'));
  const redirect = redirectOf({ planId, periodId, section, canViewAnalysis }, page.ownPlanId);
  if (redirect !== null) return <Navigate to={`${redirect}${location.search}${location.hash}`} state={location.state as unknown} replace />;
  if (!isPeriodSection(section)) return null;
  if (!page.tenantId) return <DataState state="no-permission" detail="Choose a plant to open its plans." />;
  return (
    <Page width="wide">
      <div className="space-y-6" data-testid="plan-dashboard-v2">
        <PageHeader eyebrow="Production loss analysis" title="Production period" breadcrumbs={false} documentTitle={false} />
        {!planId && <NoPlanNotice periodId={periodId} timezone={page.timezone} />}
        <PeriodDetail key={periodId} planId={planId} periodId={periodId} section={section} timezone={page.timezone} scope={page.scope} scopeState={<ScopeLoadState page={page} />} />
      </div>
    </Page>
  );
}
