import { useSites } from '@/api/v2/queries/reference-data';
import { Button } from '@/features/ux-kit/controls/button';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ActionIcon } from '@/lib/icons';
import type { MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { LifecycleActions } from '../components/lifecycle-actions';
import { RecordExtras } from '../components/record-extras';
import { RecordStatusBadge } from '../components/record-status-badge';
import { mayLeave } from '../hooks/may-leave';
import type { RecordListLink } from '../hooks/record-save-result';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { useRecordEditor } from '../hooks/use-record-editor';
import { changedFields } from '../model/changed-fields';
import { PlantEquipmentRecordPage } from '../plant-equipment/plant-equipment-page';
import { RecordPending } from '../plant-equipment/record-pending';
import { useEditingToggle } from '../plant-equipment/use-editing-toggle';
import { RecordFacts } from '../plant-equipment/record-facts';
import { PlantTotalChange } from './plant-total-change';
import { useSiteFact } from './site-select';
import { UnitAssetsSection } from './unit-assets-section';
import { UnitForm } from './unit-form';
import { unitBodyOf, unitChangeOf, unitDraftOf, validateUnit, type UnitBody, type UnitDraft } from './unit-form-model';
import { UNIT_PAGE_NAME } from './unit-help';
import { useUnitLiveText } from './unit-live';

const RETIRE_NOTE = 'Its shifts and periods after now are removed; history stays. Events, plans and profiles keep this unit; it can no longer be chosen for new records. A unit with active assets, or with an approved period after now, cannot be retired.';

/** A new unit's site when the selected plant is known to have it, else the default one (''): see `NewUnitPage`. */
export function useSiteOfPlant() {
  const sites = useSites().data?.items;
  return (siteId: string) => (sites?.some((site) => site.id === siteId) ? siteId : '');
}

interface EditorProps {
  unit: MasterUnitView;
  back: RecordListLink;
  onDone: () => void;
}

/** The edit form in the Details card: a save ends in a toast and the facts again; Cancel asks before dropping edits. */
function UnitEditor({ unit, back, onDone }: EditorProps) {
  const editor = useRecordEditor<UnitDraft, MasterUnitView, UnitBody, Partial<UnitBody>>({
    source: UNITS,
    record: unit,
    initial: unitDraftOf(unit),
    validate: validateUnit,
    toCreate: unitBodyOf,
    toChange: (draft, stored) => changedFields(unitChangeOf(draft), stored),
    kind: 'Unit',
    detailPath: (id) => `/master-data/units/${id}`,
    list: back,
  });
  const save = async () => {
    if (await editor.save()) onDone();
  };
  const cancel = async () => {
    if (await mayLeave(editor.dirty)) onDone();
  };
  return (
    <div className="space-y-4">
      {editor.alert}
      <UnitForm draft={editor.draft} errors={editor.errors} onChange={editor.patch} onSave={() => void save()} saving={editor.saving} dirty={editor.dirty} onCancel={() => void cancel()} />
    </div>
  );
}

/** The unit's facts: code, site (or the plant clock), live state, plant total (with its request) and description. */
function UnitFacts({ unit, canWrite }: { unit: MasterUnitView; canWrite: boolean }) {
  const site = useSiteFact(unit.siteId ?? '');
  const liveText = useUnitLiveText();
  const counts = unit.countsInPlantTotal ?? true;
  return (
    <RecordFacts
      oneColumn
      testId="unit-facts"
      facts={[
        { label: 'Code', value: unit.code, mono: true },
        { label: site.label, value: site.value },
        { label: 'Live', value: liveText(unit) },
        { label: 'Counts in plant total', value: <PlantTotalChange unitId={unit.id} unitName={unit.name} counts={counts} readOnly={!canWrite || unit.retiredAt !== null} /> },
        { label: 'Description', value: unit.description ?? '', wide: true },
      ]}
    />
  );
}

/** The Details card's one "!": why its facts cannot be changed here. */
function noticeOf(unit: MasterUnitView, canWrite: boolean): string | null {
  if (!canWrite) return 'Your roles in this plant read units; master-data administrators change them.';
  return unit.retiredAt !== null ? 'Retired: restore the unit to change it.' : null;
}

interface CardsProps {
  unit: MasterUnitView;
  back: RecordListLink;
  editing: boolean;
  onDone: () => void;
}

/** Details (facts, or the edit form) and custom attributes left; the unit's assets right from 1280 px (bento). */
function UnitCards({ unit, back, editing, onDone }: CardsProps) {
  const canWrite = useMasterDataWriter();
  const notice = noticeOf(unit, canWrite);
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="min-w-0 space-y-4">
        <Section framed title="Details" titleAside={notice ? <WarnGlyph text={notice} testId="unit-notice" /> : undefined} attributes={{ 'data-testid': 'unit-details-card' }}>
          {editing ? <UnitEditor unit={unit} back={back} onDone={onDone} /> : <UnitFacts unit={unit} canWrite={canWrite} />}
        </Section>
        <RecordExtras entityType="Unit" entityId={unit.id} canWrite={canWrite} />
      </div>
      <UnitAssetsSection unitId={unit.id} canAdd={canWrite && unit.retiredAt === null} />
    </div>
  );
}

/** Edit (primary, while the facts show) and Retire / Restore (grey), top right, for master-data writers. */
function UnitActions({ unit, editing, onEdit }: { unit: MasterUnitView; editing: boolean; onEdit: () => void }) {
  const retired = unit.retiredAt !== null;
  return (
    <>
      <LifecycleActions source={UNITS} id={unit.id} retired={retired} kind="unit" name={unit.name} retireNote={RETIRE_NOTE} />
      {!retired && !editing && (
        <Button type="button" onClick={onEdit} data-testid="unit-edit">
          <ActionIcon.edit aria-hidden="true" />
          Edit
        </Button>
      )}
    </>
  );
}

/**
 * `/master-data/units/:unitId` (owner 14 Dec 2026): "Plant & equipment › <unit>" with its status, Edit and Retire /
 * Restore top right; the Details card as label + value rows (Edit turns it into the form), the custom attributes and
 * the unit's assets. While the unit loads or fails the title keeps the way back; never an empty form.
 */
export function UnitRecord({ unitId, back, parent }: { unitId: string; back: RecordListLink; parent: RecordListLink }) {
  const canWrite = useMasterDataWriter();
  const query = useRecordDetail<MasterUnitView>(UNITS, unitId);
  const unit = query.data ?? null;
  const { editing, start, stop } = useEditingToggle(query.data?.id);
  const actions = unit && canWrite ? <UnitActions unit={unit} editing={editing} onEdit={start} /> : undefined;
  return (
    <PlantEquipmentRecordPage
      title={unit?.name ?? UNIT_PAGE_NAME}
      parent={parent}
      tabTitle={unit ? `${unit.name} · ${UNIT_PAGE_NAME}` : undefined}
      titleAside={unit ? <RecordStatusBadge retired={unit.retiredAt !== null} /> : undefined}
      actions={actions}
      width="wide"
    >
      {unit ? <UnitCards key={unit.id} unit={unit} back={back} editing={editing} onDone={stop} /> : <RecordPending query={query} />}
    </PlantEquipmentRecordPage>
  );
}
