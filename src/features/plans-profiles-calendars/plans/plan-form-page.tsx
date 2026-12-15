import { useParams } from 'react-router-dom';
import { usePlan } from '@/api/v2/queries/period-overview';
import { usePlanVersion } from '@/api/v2/queries/plans';
import type { PlanVersionView, PlanView } from '@/api/v2/types/plans';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, useDocumentTitle, useReturnTo } from '@/features/ux-kit/page-layout';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { planFormGate } from '../model/plan-form-gate';
import { PlanForm } from './plan-form';
import { PlanFormBand } from './plan-form-band';
import { PlanFormNotice } from './plan-form-gate';

const LIST = '/planning';
const PREFIXES = ['/planning'] as const;
const TITLE = { edit: 'Edit draft', 'new-version': 'New version' } as const;

/**
 * `/planning/plans/new` (page 35): a new plan saved as draft version 1, or the refusal for a role that cannot write
 * plans. The parent link "Plans" leads back to the list that opened it (owner P01: sub-pages name their parent).
 */
export function NewPlanPage() {
  const refs = usePlanningRefs();
  const { canWritePlans } = useCapabilities();
  const back = useReturnTo(LIST, PREFIXES);
  return (
    <Page>
      <PageHeader parent={{ to: back, label: 'Plans' }} title="New plan" />
      {canWritePlans ? (
        <PlanForm mode={{ kind: 'create' }} refs={refs} cancelTo={back} />
      ) : (
        <PlanFormNotice gate="no-write" version={null} canWritePlans={false} listExit={back} />
      )}
    </Page>
  );
}

interface LoadedProps {
  kind: 'edit' | 'new-version';
  plan: PlanView;
  version: PlanVersionView;
  back: string;
}

/** The loaded version: the read-only band, then the form, the refusal or the wrong-address notice (rulings 2, 10, 11). */
function LoadedVersionForm({ kind, plan, version, back }: LoadedProps) {
  const refs = usePlanningRefs();
  const { canWritePlans } = useCapabilities();
  const gate = planFormGate({ kind, version, canWritePlans });
  return (
    <>
      <PlanFormBand plan={plan} version={version} kind={kind} unitName={refs.unitName(version.unitId)} exitTo={gate === 'form' ? null : back} />
      {gate !== 'form' ? (
        <PlanFormNotice gate={gate} version={version} canWritePlans={canWritePlans} listExit={null} />
      ) : refs.loading ? (
        <DataState state="loading" />
      ) : (
        // keyed by the version only: the refetch after this form's own save must not remount it and lose its result
        <PlanForm key={version.id} mode={{ kind, plan, version }} refs={refs} cancelTo={back} />
      )}
    </>
  );
}

/**
 * `/planning/plans/:planId/versions/:version/edit` (the open draft, If-Match) and `/planning/plans/:planId/versions/new`
 * (the next version, prefilled from the current one): the parent link "Plan" and the title, the read-only band, the
 * form. Cancel and the parent return to the `back` the plan page handed (its `?version`), else the plan page. The tab
 * reads "<plan> · new version".
 */
function PlanVersionFormPage({ kind }: { kind: 'edit' | 'new-version' }) {
  const params = useParams();
  const planId = params.planId ?? null;
  const plan = usePlan(planId);
  const number = kind === 'edit' ? Number(params.version) : (plan.data?.currentVersion ?? null);
  const version = usePlanVersion(planId, Number.isFinite(number) ? number : null);
  const back = useReturnTo(planId ? `/planning/plans/${planId}` : LIST, PREFIXES);
  const current = plan.data;
  const shown = version.data;
  useDocumentTitle(current ? `${current.name} · ${TITLE[kind].toLowerCase()}` : `Daily operations · ${TITLE[kind]}`);
  const state = current ? dataStateOf(version) : dataStateOf(plan);
  return (
    <Page>
      <PageHeader parent={{ to: back, label: 'Plan' }} title={TITLE[kind]} documentTitle={false} />
      {state === 'ready' && current && shown ? (
        <LoadedVersionForm kind={kind} plan={current} version={shown} back={back} />
      ) : (
        <DataState state={state === 'ready' ? 'loading' : state} error={plan.error ?? version.error} onRetry={() => void (current ? version.refetch() : plan.refetch())} />
      )}
    </Page>
  );
}

/** `/planning/plans/:planId/versions/:version/edit` */
export function EditPlanVersionPage() {
  return <PlanVersionFormPage kind="edit" />;
}

/** `/planning/plans/:planId/versions/new` */
export function NewPlanVersionPage() {
  return <PlanVersionFormPage kind="new-version" />;
}
