import { Link } from 'react-router-dom';
import { useSites } from '@/api/v2/queries/reference-data';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageFootStrip } from '@/features/ux-kit/band';
import { UNIT_STATUS_FILTER_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { ActionIcon } from '@/lib/icons';
import type { MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import { useRecordPage } from '../api/use-record-queries';
import { ListBand } from '../components/list-band';
import { MasterDataLayout } from '../components/master-data-layout';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { UnitTable } from './unit-table';
import { unitsHelp } from './units-help';

/** The units list's status words and the wider Status field they need (page 45 ruling 3). */
const UNIT_STATUS = { labels: UNIT_STATUS_FILTER_LABELS, widthClass: 'sm:w-56' };

/** "Add unit" (primary, code writers) or the read-only note, before the card's help (ruling 4). */
function CardAction({ canWrite }: { canWrite: boolean }) {
  if (!canWrite) return <ReadOnlyHint readOnly />;
  return (
    <Button asChild size="sm">
      <Link to="/master-data/units/new">
        <ActionIcon.add aria-hidden="true" />
        Add unit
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
 * `/master-data/units` (page 45): eyebrow header, the area tabs, the band (search, status, sort in the URL), one framed
 * card "Unit list" with "Add unit" and its help, and "Next: Assets →".
 */
export function UnitsPage() {
  const { filters, update } = useListFilters();
  const canWrite = useMasterDataWriter();
  const { canManageMasterData } = useCapabilities();
  const units = useRecordPage<MasterUnitView>(UNITS, listQueryOf(filters));
  const sites = useSitesToShow();
  return (
    <MasterDataLayout title="Production units" eyebrow="Configuration">
      <ListBand label="Units scope" filters={filters} onChange={update} searchLabel="Search units" status={UNIT_STATUS} testId="units-band" />
      <Section framed title="Unit list" actions={<CardAction canWrite={canWrite} />} help={unitsHelp({ showSite: sites !== null })} attributes={{ 'data-testid': 'units-card' }}>
        <UnitTable units={units} filters={filters} sites={sites} />
      </Section>
      {canManageMasterData && <PageFootStrip next={{ to: '/master-data/assets', label: 'Assets' }} />}
    </MasterDataLayout>
  );
}
