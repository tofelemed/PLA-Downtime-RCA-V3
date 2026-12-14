import { Button } from '@/features/ux-kit/controls/button';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ActionIcon } from '@/lib/icons';
import type { MasterAssetView, MasterUnitView } from '../api/master-data-types';
import { ASSETS, UNITS } from '../api/record-resource';
import { useRecordDetail, useRecordLookup } from '../api/use-record-queries';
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
import { CriticalityBadge } from './asset-cells';
import { AssetForm, CRITICALITY_OPTIONS, STATUS_OPTIONS } from './asset-form';
import { assetBodyOf, assetDraftOf, validateAsset, type AssetBody, type AssetDraft } from './asset-form-model';

const RETIRE_NOTE = 'Events and investigations keep this asset; it can no longer be chosen for new records.';
const PAGE_NAME = 'Asset';

interface EditorProps {
  asset: MasterAssetView;
  back: RecordListLink;
  onDone: () => void;
}

/** The edit form in the Details card: a save ends in a toast and the facts again; Cancel asks before dropping edits. */
function AssetEditor({ asset, back, onDone }: EditorProps) {
  const editor = useRecordEditor<AssetDraft, MasterAssetView, AssetBody, Partial<AssetBody>>({
    source: ASSETS,
    record: asset,
    initial: assetDraftOf(asset),
    validate: validateAsset,
    toCreate: assetBodyOf,
    toChange: (draft, stored) => changedFields(assetBodyOf(draft), stored),
    kind: 'Asset',
    detailPath: (id) => `/master-data/assets/${id}`,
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
      <AssetForm draft={editor.draft} errors={editor.errors} onChange={editor.patch} onSave={() => void save()} saving={editor.saving} dirty={editor.dirty} onCancel={() => void cancel()} />
    </div>
  );
}

const labelIn = (options: ReadonlyArray<{ value: string; label: string }>, value: string | null) => (value ? (options.find((option) => option.value === value)?.label ?? value) : '');

/** The asset's facts; its unit by name, retired units too (a retired asset keeps its unit's name). */
function AssetFacts({ asset }: { asset: MasterAssetView }) {
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'all', sort: 'code' });
  const unit = units.items.find((entry) => entry.id === asset.unitId);
  return (
    <RecordFacts
      testId="asset-facts"
      facts={[
        { label: 'Code', value: asset.code, mono: true },
        { label: 'Production unit', value: unit ? codeNameLabel(unit) : '' },
        { label: 'Asset type', value: asset.assetType ?? '' },
        { label: 'Criticality', value: asset.criticality ? <CriticalityBadge value={labelIn(CRITICALITY_OPTIONS, asset.criticality)} /> : '' },
        { label: 'Operating status', value: labelIn(STATUS_OPTIONS, asset.status) },
        { label: 'Manufacturer', value: asset.manufacturer ?? '' },
        { label: 'Model', value: asset.model ?? '' },
        { label: 'Serial number', value: asset.serialNumber ?? '', mono: true },
        { label: 'Location', value: asset.location ?? '' },
        { label: 'Description', value: asset.description ?? '', wide: true },
      ]}
    />
  );
}

/** The Details card's one "!": why its facts cannot be changed here. */
function noticeOf(asset: MasterAssetView, canWrite: boolean): string | null {
  if (!canWrite) return 'Your roles in this plant read assets; master-data writers change them.';
  return asset.retiredAt !== null ? 'Retired: restore the asset to change it.' : null;
}

/** The Details card (facts, or the edit form) and the custom attributes, folded when they have rows. */
function AssetCards({ asset, back, editing, onDone }: EditorProps & { editing: boolean }) {
  const canWrite = useMasterDataWriter();
  const notice = noticeOf(asset, canWrite);
  return (
    <>
      <Section framed title="Details" titleAside={notice ? <WarnGlyph text={notice} testId="asset-notice" /> : undefined} attributes={{ 'data-testid': 'asset-details-card' }}>
        {editing ? <AssetEditor asset={asset} back={back} onDone={onDone} /> : <AssetFacts asset={asset} />}
      </Section>
      <RecordExtras entityType="Asset" entityId={asset.id} canWrite={canWrite} fold />
    </>
  );
}

/** Retire / Restore (grey) and Edit (primary, while the facts show), top right, for master-data writers. */
function AssetActions({ asset, editing, onEdit }: { asset: MasterAssetView; editing: boolean; onEdit: () => void }) {
  const retired = asset.retiredAt !== null;
  return (
    <>
      <LifecycleActions source={ASSETS} id={asset.id} retired={retired} kind="asset" name={asset.name} retireNote={RETIRE_NOTE} />
      {!retired && !editing && (
        <Button type="button" onClick={onEdit} data-testid="asset-edit">
          <ActionIcon.edit aria-hidden="true" />
          Edit
        </Button>
      )}
    </>
  );
}

/**
 * `/master-data/assets/:assetId` (owner 14 Dec 2026): "Plant & equipment › <asset>" (the parent is the unit or hierarchy
 * page it was opened from, `?back=`), its status, Retire / Restore and Edit top right; the Details card as label + value
 * rows (Edit turns it into the form) and the custom attributes.
 */
export function AssetRecord({ assetId, back, parent }: { assetId: string; back: RecordListLink; parent: RecordListLink }) {
  const canWrite = useMasterDataWriter();
  const query = useRecordDetail<MasterAssetView>(ASSETS, assetId);
  const asset = query.data ?? null;
  const { editing, start, stop } = useEditingToggle(query.data?.id);
  const actions = asset && canWrite ? <AssetActions asset={asset} editing={editing} onEdit={start} /> : undefined;
  return (
    <PlantEquipmentRecordPage
      title={asset?.name ?? PAGE_NAME}
      parent={parent}
      tabTitle={asset ? `${codeNameLabel(asset)} · ${PAGE_NAME}` : PAGE_NAME}
      titleAside={asset ? <RecordStatusBadge retired={asset.retiredAt !== null} /> : undefined}
      actions={actions}
      alsoAllowed={canWrite}
    >
      {asset ? <AssetCards key={asset.id} asset={asset} back={back} editing={editing} onDone={stop} /> : <RecordPending query={query} />}
    </PlantEquipmentRecordPage>
  );
}
