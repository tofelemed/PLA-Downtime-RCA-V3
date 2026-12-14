import { Link, useNavigate } from 'react-router-dom';
import type { OrganizationView, PlantView } from '@/api/v2/types/administration';
import type { DirectoryOrganization, DirectoryPlant } from '@/api/v2/types/plant-directory';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import type { StepOutcome } from '@/features/ux-kit/step-form';
import { HIERARCHY_FIELD_VOCABULARY } from './hierarchy-field-vocabulary';
import { organizationEditPath, plantEditPath } from './hierarchy-columns';
import { PLANTS_PAGE } from './plants-page-path';
import type { CreatedPlant, CreatedRecord } from './use-hierarchy-create';

/** The directory entry of a plant view (what the header selection stores). */
function directoryPlantOf(plant: PlantView): DirectoryPlant {
  const { id, code, name, organizationId, timezone, calendarSystem, digits, weekStart, canEdit } = plant;
  return { id, code, name, organizationId, timezone, calendarSystem, digits, weekStart, canEdit };
}

function directoryOrganizationOf(organization: OrganizationView | undefined): DirectoryOrganization | undefined {
  if (!organization) return undefined;
  const { id, code, name, canEdit } = organization;
  return { id, code, name, canEdit };
}

interface OutcomeInput {
  /** "Add another": a fresh form that keeps the organization, week, calendar and digits */
  onAddAnother: () => void;
  listLabel: string;
}

interface PlantChoice {
  /** the plant the header shows now */
  current: string | undefined;
  switchToIt: () => void;
}

/**
 * A plant created (owner decision 22 Oct 2026): units, assets and products are created in the plant selected in the
 * header, so "Switch to <plant>" is the primary action (it selects the plant and opens the plant list); then the
 * plant's page, Add another and the list.
 */
function plantOutcome({ plant }: CreatedPlant, { onAddAnother, listLabel }: OutcomeInput, { current, switchToIt }: PlantChoice): StepOutcome {
  return {
    kind: 'success',
    title: 'Plant created',
    detail: current ? `${codeNameLabel(plant)}. Until you switch, you stay in ${current}.` : codeNameLabel(plant),
    actions: (
      <>
        <Button type="button" onClick={switchToIt} data-testid="plant-created-switch">Switch to {plant.name}</Button>
        <Button asChild variant="secondary"><Link to={plantEditPath(plant.id)}>View plant</Link></Button>
        <Button type="button" variant="secondary" onClick={onAddAnother}>Add another</Button>
        <Button asChild variant="secondary"><Link to={PLANTS_PAGE}>{listLabel}</Link></Button>
      </>
    ),
  };
}

/** An organization created: its first plant next (plants hold the units, users and data), then its page and Add another. */
function organizationOutcome(organization: OrganizationView, { onAddAnother, listLabel }: OutcomeInput): StepOutcome {
  return {
    kind: 'success',
    title: 'Organization created',
    detail: codeNameLabel(organization),
    actions: (
      <>
        <Button asChild><Link to={`${PLANTS_PAGE}/new?organizationId=${encodeURIComponent(organization.id)}`}>Add a plant</Link></Button>
        <Button asChild variant="secondary"><Link to={organizationEditPath(organization.id)}>View organization</Link></Button>
        <Button type="button" variant="secondary" onClick={onAddAnother}>Add another</Button>
        <Button asChild variant="secondary"><Link to={PLANTS_PAGE}>{listLabel}</Link></Button>
      </>
    ),
  };
}

/** The success screen of the create form: built from what was saved; null until then. */
export function useCreatedOutcome(created: CreatedRecord | null, input: OutcomeInput): StepOutcome | null {
  const { selection, setSelection } = usePlantSelection();
  const navigate = useNavigate();
  if (!created) return null;
  if (created.kind === 'organization') return organizationOutcome(created.organization, input);
  const switchToIt = () => {
    setSelection({ organization: directoryOrganizationOf(created.organization), tenant: directoryPlantOf(created.plant) });
    navigate(PLANTS_PAGE);
  };
  return plantOutcome(created, input, { current: selection?.tenant?.name, switchToIt });
}

/** The failure screen: the server's reason in plain words and the way back to the form, where the refused fields are marked. */
export function refusedOutcome(failure: unknown, plant: boolean, onBack: () => void): StepOutcome | null {
  if (!failure) return null;
  return {
    kind: 'error',
    title: plant ? 'The plant was not created' : 'The organization was not created',
    detail: describeError(failure, undefined, HIERARCHY_FIELD_VOCABULARY).message,
    actions: (
      <Button type="button" onClick={onBack} data-testid="hierarchy-refused-back">
        Back to the form
      </Button>
    ),
  };
}
