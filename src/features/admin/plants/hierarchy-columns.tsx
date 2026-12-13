import { useDeleteOrganization, useDeletePlant } from '@/api/v2/queries/administration-config';
import type { OrganizationView, PlantView } from '@/api/v2/types/administration';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { CALENDAR_SYSTEM_LABELS, labelOf } from '@/features/ux-kit/labels';
import { weekStartLabel } from '@/features/settings/week-start-choices';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { AddPlantLink, DeleteButton, EditLink } from './hierarchy-row-actions';

/** A code in the identifier style (design system §8, ruling 5). */
const code = (value: string) => <span className="font-mono">{value}</span>;
const NO_ORGANIZATION = 'Not recorded';
/** A plant without a zone of its own; the sites are named only while the app shows them. */
const noZoneOf = (showsSites: boolean) => (showsSites ? 'From its sites' : 'Not set');

const ACTIONS_HEADER = { header: <span className="sr-only">Actions</span>, headerLabel: 'Actions' };
const WIDE_ACTIONS = 'flex justify-end gap-1 whitespace-nowrap';
const STACKED_ACTIONS = 'flex flex-wrap items-center gap-1';

/**
 * The row's Edit, Add plant and Delete, as the server's flags allow. A super administrator's trash stays when the record
 * is not empty, disabled with the server's reason (UI review 44.1); other roles see none.
 */
function useOrganizationActions() {
  const remove = useDeleteOrganization();
  const feedback = useCommandFeedback();
  return (org: OrganizationView, className: string) => (
    <div className={className}>
      {org.canEdit && <EditLink kind="organization" id={org.id} name={org.name} />}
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
    return [{ id: 'organization', header: 'Organization', cell: (org) => <StackedCell lines={[{ parts: [<span key="name" className="font-medium">{org.name}</span>, <span key="code" className="text-muted-foreground">{code(org.code)}</span>] }]} action={actions(org, STACKED_ACTIONS)} /> }];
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
    <div className={className}>
      {plant.canEdit && <EditLink kind="plant" id={plant.id} name={plant.name} />}
      {(plant.canDelete || plant.deleteBlockedReason) && (
        <DeleteButton name={plant.name} kind="plant" blockedReason={plant.deleteBlockedReason} onConfirm={() => feedback(() => remove.submit(plant.id), 'Plant deleted')} />
      )}
    </div>
  );
}

const calendarOf = (plant: PlantView) => labelOf(CALENDAR_SYSTEM_LABELS, plant.calendarSystem);

/** One plant as stacked lines: name and code, the organization, "Asia/Tehran · Gregorian · Week starts Saturday". */
function stackedPlant(plant: PlantView, noZone: string) {
  return [
    { parts: [<span key="name" className="font-medium">{plant.name}</span>, <span key="code" className="text-muted-foreground">{code(plant.code)}</span>] },
    { parts: [plant.organizationName ?? NO_ORGANIZATION] },
    { parts: [plant.timezone ?? noZone, calendarOf(plant), `Week starts ${weekStartLabel(plant.weekStart)}`], tone: 'muted' as const, keepWhole: true },
  ];
}

/** Wide: today's columns, codes in monospace. Below 640 px one stacked column with every fact and the actions (ruling 7). */
export function usePlantColumns(wide: boolean, showsSites: boolean): ReadonlyArray<DataTableColumn<PlantView>> {
  const actions = usePlantActions();
  const noZone = noZoneOf(showsSites);
  if (!wide) return [{ id: 'plant', header: 'Plant', cell: (plant) => <StackedCell lines={stackedPlant(plant, noZone)} action={actions(plant, STACKED_ACTIONS)} /> }];
  return [
    { id: 'name', header: 'Plant', cell: (plant) => plant.name },
    { id: 'code', header: 'Code', cell: (plant) => code(plant.code), nowrap: true },
    { id: 'org', header: 'Organization', cell: (plant) => plant.organizationName ?? NO_ORGANIZATION },
    { id: 'zone', header: 'Time zone', cell: (plant) => plant.timezone ?? noZone, nowrap: true },
    { id: 'calendar', header: 'Calendar', cell: calendarOf, nowrap: true },
    { id: 'week', header: 'Week starts', cell: (plant) => weekStartLabel(plant.weekStart), nowrap: true },
    { id: 'actions', ...ACTIONS_HEADER, cell: (plant) => actions(plant, WIDE_ACTIONS) },
  ];
}
