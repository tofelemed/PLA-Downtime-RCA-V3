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
 * Where the address must go instead, or null: a period that has a plan opened at `/periods/:id` goes to its plan route
 * (keeping a valid tab); an unknown tab goes to Reconciliation; an operator goes to Actuals & quality.
 */
function redirectOf({ planId, periodId, section, canViewAnalysis }: Address, redirectPlanId: string | null): string | null {
  if (redirectPlanId) return periodPath(redirectPlanId, periodId, isPeriodSection(section) ? section : '');
  if (!isPeriodSection(section)) return periodPath(planId, periodId);
  if (!canViewAnalysis && section !== QUALITY_ONLY_SECTION) return periodPath(planId, periodId, QUALITY_ONLY_SECTION);
  return null;
}

/**
 * `/plans/:planId/periods/:periodId` — one period's accounting workspace as its own page (page 10): the eyebrow and
 * title, the band (period selector, steps, unit, revision and ledger, exits), the workflow strip, the tabs and the
 * foot strip. The browser tab keeps the period ("HDPE Extruder 1 — 29 Oct 2026 · Day"). A disposition writer without
 * the analysis screens (an operator) is sent to Actuals & quality, the one section they reach.
 *
 * `/periods/:periodId` (owner, 8 Dec 2026) renders the same page for a period without a plan (a declared day whose
 * target comes from the OT feed), with an info note at the top saying so; a period that has a plan is redirected to its
 * plan route, so each period has one address.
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
  const redirect = redirectOf({ planId, periodId, section, canViewAnalysis }, page.redirectPlanId);
  if (redirect !== null) return <Navigate to={`${redirect}${location.search}`} state={location.state as unknown} replace />;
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
