import type { MouseEvent } from 'react';
import { useDeleteOrganization, useDeletePlant } from '@/api/v2/queries/administration-config';
import type { OrganizationView, PlantView } from '@/api/v2/types/administration';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { AddPlantLink, DeleteButton } from './hierarchy-row-actions';
import { PLANTS_PAGE } from './plants-page-path';

/** The edit pages a row opens (the whole row is the link, owner 14 Dec 2026). */
export const organizationEditPath = (id: string) => `${PLANTS_PAGE}/organizations/${encodeURIComponent(id)}/edit`;
export const plantEditPath = (id: string) => `${PLANTS_PAGE}/${encodeURIComponent(id)}/edit`;

/** A code in the identifier style (design system §8, ruling 5). */
const code = (value: string) => <span className="font-mono">{value}</span>;
const NO_ORGANIZATION = 'Not recorded';
/** A plant without a zone of its own; the sites are named only while the app shows them. */
const noZoneOf = (showsSites: boolean) => (showsSites ? 'From its sites' : 'Not set');

const ACTIONS_HEADER = { header: <span className="sr-only">Actions</span>, headerLabel: 'Actions' };
const WIDE_ACTIONS = 'flex justify-end gap-1 whitespace-nowrap';
const STACKED_ACTIONS = 'flex flex-wrap items-center gap-1';
/** The actions wrapper stops a click (also one from the delete dialog's portal) from opening the row. */
const stop = (event: MouseEvent) => event.stopPropagation();

/**
 * The row's Add plant and Delete (small), as the server's flags allow; Edit is the row itself. A super administrator's
 * trash stays when the record is not empty, disabled with the server's reason (UI review 44.1); other roles see none.
 */
function useOrganizationActions() {
  const remove = useDeleteOrganization();
  const feedback = useCommandFeedback();
  return (org: OrganizationView, className: string) => (
    <div className={className} onClick={stop}>
      {org.canAddPlants && <AddPlantLink organizationId={org.id} organizationName={org.name} />}
      {(org.canDelete || org.deleteBlockedReason) && (
        <DeleteButton name={org.name} kind="organization" blockedReason={org.deleteBlockedReason} onConfirm={() => feedback(() => remove.submit(org.id), 'Organization deleted')} />
      )}
    </div>
  );
}

/** Wide: Organization · Code · actions. Below 640 px one stacked column: the name and code, then the actions (ruling 7). */
export function useOrganizationColumns(wide: boolean): ReadonlyArray<DataTableColumn<OrganizationView>> {
  const actions = useOrganizationActions();
  if (!wide) {
    return [{ id: 'organization', header: 'Organization', cell: (org) => <StackedCell lines={[{ parts: [<span key="name">{org.name}</span>, <span key="code" className="text-muted-foreground">{code(org.code)}</span>] }]} action={actions(org, STACKED_ACTIONS)} /> }];
  }
  return [
    { id: 'name', header: 'Organization', cell: (org) => org.name },
    { id: 'code', header: 'Code', cell: (org) => code(org.code), nowrap: true },
    { id: 'actions', ...ACTIONS_HEADER, cell: (org) => actions(org, WIDE_ACTIONS) },
  ];
}

function usePlantActions() {
  const remove = useDeletePlant();
  const feedback = useCommandFeedback();
  return (plant: PlantView, className: string) => (
    <div className={className} onClick={stop}>
      {(plant.canDelete || plant.deleteBlockedReason) && (
        <DeleteButton name={plant.name} kind="plant" blockedReason={plant.deleteBlockedReason} onConfirm={() => feedback(() => remove.submit(plant.id), 'Plant deleted')} />
      )}
    </div>
  );
}

export interface PlantColumnOptions {
  /** 640 px and wider: one value per column; narrower: one stacked column */
  wide: boolean;
  showsSites: boolean;
  /** the user sees more than one organization: each plant names its own */
  withOrganization: boolean;
}

/** One plant as stacked lines: name and code, then the organization (when several) and the time zone. */
function stackedPlant(plant: PlantView, noZone: string, withOrganization: boolean) {
  const second = withOrganization ? [plant.organizationName ?? NO_ORGANIZATION, plant.timezone ?? noZone] : [plant.timezone ?? noZone];
  return [
    { parts: [<span key="name">{plant.name}</span>, <span key="code" className="text-muted-foreground">{code(plant.code)}</span>] },
    { parts: second, tone: 'muted' as const, keepWhole: true },
  ];
}

/**
 * Wide (owner 14 Dec 2026, only the important columns): Plant · Code · Organization (when the user sees several) · Time
 * zone · actions; the calendar and the week are Plant settings' own. Below 640 px one stacked column (ruling 7).
 */
export function usePlantColumns({ wide, showsSites, withOrganization }: PlantColumnOptions): ReadonlyArray<DataTableColumn<PlantView>> {
  const actions = usePlantActions();
  const noZone = noZoneOf(showsSites);
  if (!wide) return [{ id: 'plant', header: 'Plant', cell: (plant) => <StackedCell lines={stackedPlant(plant, noZone, withOrganization)} action={actions(plant, STACKED_ACTIONS)} /> }];
  const organization: DataTableColumn<PlantView> = { id: 'org', header: 'Organization', cell: (plant) => plant.organizationName ?? NO_ORGANIZATION };
  return [
    { id: 'name', header: 'Plant', cell: (plant) => plant.name },
    { id: 'code', header: 'Code', cell: (plant) => code(plant.code), nowrap: true },
    ...(withOrganization ? [organization] : []),
    { id: 'zone', header: 'Time zone', cell: (plant) => plant.timezone ?? noZone, nowrap: true },
    { id: 'actions', ...ACTIONS_HEADER, cell: (plant) => actions(plant, WIDE_ACTIONS) },
  ];
}
