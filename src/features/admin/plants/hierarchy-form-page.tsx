import { useNavigate, useParams } from 'react-router-dom';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { StepForm, useSteps } from '@/features/ux-kit/step-form';
import { PageGate } from '../shared/page-gate';
import { HierarchyEditForm } from './hierarchy-edit-form';
import { hierarchyCreateSteps, stepOfErrors } from './hierarchy-create-steps';
import { refusedOutcome, useCreatedOutcome } from './hierarchy-create-outcome';
import { PLANTS_PAGE } from './plants-page-path';
import { useHierarchyForm } from './use-hierarchy-form';

const EYEBROW = 'Configuration';

type Kind = 'organization' | 'plant';

const titleOf = (kind: Kind) => (kind === 'plant' ? 'New plant' : 'New organization');

/** `/setup/plants/organizations/new` and `/setup/plants/new`: "Plant setup › New plant" (the parent clickable). */
export function HierarchyFormPage({ kind }: { kind: Kind }) {
  const { canManagePlants, isSuperAdmin } = useCapabilities();
  const allowed = kind === 'plant' ? canManagePlants : isSuperAdmin;
  return (
    <PageGate title={titleOf(kind)} allowed={allowed} deniedText="Only a super administrator (or the organization’s administrator, for plants) can do this." eyebrow={EYEBROW}>
      <HierarchyForm kind={kind} />
    </PageGate>
  );
}

/**
 * The create form as a step form (owner 14 Dec 2026): a plant's identity → location & clock → review, an
 * organization's identity → review; then the success screen (what to do next) or the failure screen (the reason and the
 * way back to the step with the refused field). Cancel asks first when something was typed.
 */
function HierarchyForm({ kind }: { kind: Kind }) {
  const plant = kind === 'plant';
  const navigate = useNavigate();
  const parentLabel = pageNameOf(PLANTS_PAGE);
  const form = useHierarchyForm(plant);
  const steps = hierarchyCreateSteps(form, plant);
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.addAnother();
    state.goTo(0);
  };
  const backToForm = () => {
    form.create.clearFailure();
    state.goTo(stepOfErrors(form.errors, steps.map((step) => step.key)));
  };
  const created = useCreatedOutcome(form.create.created, { onAddAnother: addAnother, listLabel: parentLabel });
  const cancel = async () => {
    if (await form.confirmLeave()) navigate(PLANTS_PAGE);
  };
  return (
    <Page>
      <PageHeader parent={{ to: PLANTS_PAGE, label: parentLabel }} title={titleOf(kind)} />
      <StepForm
        testId="hierarchy-form"
        steps={steps}
        state={state}
        submitLabel={plant ? 'Create plant' : 'Create organization'}
        onSubmit={() => void form.save()}
        submitting={form.create.busy}
        onCancel={() => void cancel()}
        outcome={created ?? refusedOutcome(form.create.failure, plant, backToForm)}
      />
    </Page>
  );
}

/** Route element of `/setup/plants/organizations/new`. */
export const OrganizationNewPage = () => <HierarchyFormPage kind="organization" />;
/** Route element of `/setup/plants/new`. */
export const PlantNewPage = () => <HierarchyFormPage kind="plant" />;

/** Route element of `/setup/plants/organizations/:organizationId/edit`. */
export function OrganizationEditPage() {
  const { organizationId = '' } = useParams();
  return <HierarchyEditForm kind="organization" id={organizationId} />;
}

/** Route element of `/setup/plants/:plantId/edit`. */
export function PlantEditPage() {
  const { plantId = '' } = useParams();
  return <HierarchyEditForm kind="plant" id={plantId} />;
}
