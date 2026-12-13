import { useParams } from 'react-router-dom';
import { useSites } from '@/api/v2/queries/reference-data';
import { DataState } from '@/features/ux-kit/data-state';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import type { MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { MasterDataLayout } from '../components/master-data-layout';
import { RecordExtras } from '../components/record-extras';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { useRecordBack } from '../hooks/use-record-back';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { useRecordEditor } from '../hooks/use-record-editor';
import type { RecordListLink } from '../hooks/record-save-result';
import { changedFields } from '../model/changed-fields';
import { UnitAssetsSection } from './unit-assets-section';
import { UnitBand } from './unit-band';
import { UnitForm } from './unit-form';
import { unitBodyOf, unitChangeOf, unitDraftOf, validateUnit, type UnitBody, type UnitDraft } from './unit-form-model';
import { UNIT_PAGE_NAME, unitDetailsHelp } from './unit-help';

const LIST = { to: '/master-data/units', label: 'Production units' };
/** "Add unit" / "Open" in the plant hierarchy: Back and Cancel return there */
const ORIGINS = [{ prefix: '/setup/hierarchy', label: 'Plant hierarchy' }];
const EYEBROW = 'Configuration';

/**
 * A new unit's site when the selected plant is known to have it, else the default one (''): after a plant switch the
 * Site field may be hidden or its sites still loading, and the other plant's site would be refused.
 */
function useSiteOfPlant() {
  const sites = useSites().data?.items;
  return (siteId: string) => (sites?.some((site) => site.id === siteId) ? siteId : '');
}

function UnitEditor({ unit, back }: { unit: MasterUnitView | null; back: RecordListLink }) {
  const canWrite = useMasterDataWriter();
  const siteOfPlant = useSiteOfPlant();
  const editor = useRecordEditor<UnitDraft, MasterUnitView, UnitBody, Partial<UnitBody>>({
    source: UNITS,
    record: unit,
    initial: unitDraftOf(unit),
    validate: validateUnit,
    toCreate: (draft) => unitBodyOf({ ...draft, siteId: siteOfPlant(draft.siteId) }),
    toChange: (draft, stored) => changedFields(unitChangeOf(draft), stored),
    kind: 'Unit',
    detailPath: (id) => `/master-data/units/${id}`,
    list: back,
  });
  const retired = unit?.retiredAt != null;
  return (
    <div className="space-y-4">
      {editor.alert}
      <UnitForm
        draft={editor.draft}
        errors={editor.errors}
        onChange={editor.patch}
        onSave={() => void editor.save()}
        saving={editor.saving}
        dirty={editor.dirty}
        isNew={unit === null}
        readOnly={!canWrite || retired}
        cancelTo={back.to}
        unitId={unit?.id}
      />
      {editor.dialog}
    </div>
  );
}

/** The one framed card of the form (page 46 ruling 4), with its help. */
function DetailsCard({ unit, back }: { unit: MasterUnitView | null; back: RecordListLink }) {
  const showsSites = useShowsSites();
  return (
    <Section framed title="Details" help={unitDetailsHelp({ showsSites })}>
      <UnitEditor unit={unit} back={back} />
    </Section>
  );
}

/** `/master-data/units/new`: eyebrow and "Create production unit", no band (no object yet), the Details card (ruling 11). */
function NewUnitPage({ back }: { back: RecordListLink }) {
  return (
    <MasterDataLayout title="Create production unit" eyebrow={EYEBROW}>
      <DetailsCard unit={null} back={back} />
    </MasterDataLayout>
  );
}

/**
 * `/master-data/units/new` and `/master-data/units/:unitId` (page 46): eyebrow "Configuration" and the title
 * "Production unit" (the refusal names the page, not the unit), the tab "<unit> · Production unit"; the band, the
 * Details card, the unit's assets, and its custom attributes and data source mappings. While the unit loads or fails
 * the band keeps the way back; never an empty form.
 */
export function UnitDetailPage() {
  const { unitId } = useParams<{ unitId: string }>();
  const canWrite = useMasterDataWriter();
  const query = useRecordDetail<MasterUnitView>(UNITS, unitId ?? null);
  const unit = query.data ?? null;
  const back = useRecordBack(LIST, ORIGINS);
  if (!unitId) return <NewUnitPage back={back} />;
  return (
    <MasterDataLayout title={UNIT_PAGE_NAME} eyebrow={EYEBROW} tabTitle={unit ? `${unit.name} · ${UNIT_PAGE_NAME}` : undefined}>
      <UnitBand unit={unit} back={back} canWrite={canWrite} />
      {!unit && (query.isError ? <FriendlyErrorAlert error={query.error} onRetry={() => void query.refetch()} /> : <DataState state="loading" />)}
      {unit && (
        <>
          {/* keyed: the selector opens another unit on the same route, and the form starts from that unit */}
          <DetailsCard key={unit.id} unit={unit} back={back} />
          <UnitAssetsSection unitId={unit.id} canAdd={canWrite && unit.retiredAt === null} />
          <RecordExtras key={unit.id} entityType="Unit" entityId={unit.id} canWrite={canWrite} helps={{ eyebrow: UNIT_PAGE_NAME }} />
        </>
      )}
    </MasterDataLayout>
  );
}
