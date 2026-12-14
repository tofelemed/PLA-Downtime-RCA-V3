import { Link } from 'react-router-dom';
import { useSites } from '@/api/v2/queries/reference-data';
import { Button } from '@/features/ux-kit/controls/button';
import { UNIT_STATUS_FILTER_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { ActionIcon } from '@/lib/icons';
import type { MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import { useRecordPage } from '../api/use-record-queries';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { ListFilterFields } from '../plant-equipment/list-filters';
import { PlantEquipmentPage } from '../plant-equipment/plant-equipment-page';
import { UnitTable } from './unit-table';

/** "New unit" at the right end of the units card head (small, primary, master-data writers). */
function NewUnit() {
  return (
    <Button asChild size="sm">
      <Link to="/master-data/units/new">
        <ActionIcon.add aria-hidden="true" />
        New unit
      </Link>
    </Button>
  );
}

/** The plant's sites when it has more than one (Ask 45.1 (a)): with one site the column would repeat one value. */
function useSitesToShow() {
  const sites = useSites();
  return useShowsSites() ? (sites.data?.items ?? null) : null;
}

/**
 * `/master-data/units` (Configuration › Plant & equipment › Production units, owner 14 Dec 2026): the tabs top right; one
 * card whose head holds its three filters on the left (search, status, sort; in the URL) and "New unit" at the right end.
 */
export function UnitsPage() {
  const { filters, update } = useListFilters();
  const canWrite = useMasterDataWriter();
  const units = useRecordPage<MasterUnitView>(UNITS, listQueryOf(filters));
  const sites = useSitesToShow();
  const filterFields = <ListFilterFields label="Units filters" filters={filters} onChange={update} searchLabel="Search units" statusLabels={UNIT_STATUS_FILTER_LABELS} testId="units-band" />;
  return (
    <PlantEquipmentPage readOnly={!canWrite}>
      <Section framed title="Production units" titleAside={filterFields} actions={canWrite ? <NewUnit /> : undefined} attributes={{ 'data-testid': 'units-card' }}>
        <UnitTable units={units} filters={filters} sites={sites} />
      </Section>
    </PlantEquipmentPage>
  );
}
