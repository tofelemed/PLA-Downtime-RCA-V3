import { useState } from 'react';
import { Link } from 'react-router-dom';
import { withReturnTo } from '@/features/ux-kit/page-layout';
import { Button } from '@/features/ux-kit/controls/button';
import { useV2InfiniteList, flattenPages } from '@/api/v2/queries/use-v2-list';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { EntityIcon } from '@/lib/icons';
import type { DirectoryOrganization as Organization, DirectoryPlant as Tenant } from '@/api/v2/types/plant-directory';
import type { MasterUnitView } from '../api/master-data-types';
import { useMayOpenSection } from '../hooks/use-may-open-section';
import { HierarchyEditLink } from './hierarchy-edit-link';
import { HierarchyNode } from './hierarchy-node';
import { HIERARCHY_PATH, statusIndentOf, UNITS_PATH } from './record-label';
import { TreeError } from './tree-error';
import { UnitNode } from './unit-node';

const PAGE = 50;
const STATUS_CLASS = 'py-1 text-[13px] text-muted-foreground';

function PlantUnits({ level, canWrite }: { level: number; canWrite: boolean }) {
  const units = useV2InfiniteList<MasterUnitView>({
    resource: 'units',
    path: '/units',
    query: { status: 'active', sort: 'code', limit: PAGE },
    key: { filters: { kind: '/units', tree: true } },
  });
  const rows = flattenPages(units.data?.pages);
  const indent = { paddingInlineStart: statusIndentOf(level) };
  if (units.isLoading) return <li className={STATUS_CLASS} style={indent}>Loading units…</li>;
  if (units.isError) {
    return (
      <li>
        <TreeError text="The units could not be loaded." onRetry={() => void units.refetch()} indent={indent.paddingInlineStart} />
      </li>
    );
  }
  if (rows.length === 0) return <li className={STATUS_CLASS} style={indent}>No active units</li>;
  return (
    <>
      {rows.map((unit) => (
        <UnitNode key={unit.id} unit={unit} level={level} canWrite={canWrite} />
      ))}
      {units.hasNextPage && (
        <li className="py-1" style={indent}>
          <Button size="sm" variant="secondary" disabled={units.isFetchingNextPage} onClick={() => void units.fetchNextPage()}>
            Show more units
          </Button>
        </li>
      )}
    </>
  );
}

export interface PlantNodeProps {
  organization: Organization;
  plant: Tenant;
  acting: boolean;
  level: number;
  canWrite: boolean;
  onSwitch: (organization: Organization, plant: Tenant) => void;
}

/**
 * A plant of the organisation. The selected (acting) plant lists its units lazily; every request acts on
 * the selected plant, so another plant offers "Switch to this plant" to see its units. The selected plant opens
 * whenever it becomes the selected one, unless the reader closed it (UI review 48.2); "Add unit" shows only to writers
 * who may open the unit pages (48.3).
 */
export function PlantNode({ organization, plant, acting, level, canWrite, onSwitch }: PlantNodeProps) {
  const [toggled, setToggled] = useState<boolean | null>(null);
  const expanded = toggled ?? acting;
  const mayOpenUnits = useMayOpenSection(UNITS_PATH);
  const mayAddUnit = canWrite && mayOpenUnits;
  const primary = acting ? (
    mayAddUnit ? (
      <Button size="sm" variant="secondary" asChild>
        <Link to={withReturnTo(`${UNITS_PATH}/new`, HIERARCHY_PATH)} aria-label={`Add unit to ${plant.name}`}>Add unit</Link>
      </Button>
    ) : null
  ) : (
    <Button size="sm" variant="secondary" onClick={() => onSwitch(organization, plant)}>
      Switch to this plant
    </Button>
  );
  const actions = (
    <>
      <HierarchyEditLink kind="plant" id={plant.id} name={plant.name} canEdit={plant.canEdit} />
      {primary}
    </>
  );
  return (
    <HierarchyNode
      level={level}
      icon={EntityIcon.plant}
      kind="Plant"
      label={plant.name}
      code={plant.code}
      badge={acting ? <StatusBadge tone="neutral">Selected plant</StatusBadge> : undefined}
      expandable={acting}
      expanded={acting && expanded}
      onToggle={() => setToggled(!expanded)}
      actions={actions}
    >
      {acting && expanded && <PlantUnits level={level + 1} canWrite={canWrite} />}
    </HierarchyNode>
  );
}
