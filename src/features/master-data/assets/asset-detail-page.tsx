import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import type { MasterAssetView } from '../api/master-data-types';
import { ASSETS } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { CustomAttributesSection } from '../components/custom-attributes-section';
import { LifecycleActions } from '../components/lifecycle-actions';
import { MasterDataLayout } from '../components/master-data-layout';
import { SourceMappingsSection } from '../components/source-mappings-section';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { useRecordBack } from '../hooks/use-record-back';
import { useRecordEditor } from '../hooks/use-record-editor';
import type { RecordListLink } from '../hooks/record-save-result';
import { changedFields } from '../model/changed-fields';
import { AssetBand } from './asset-band';
import { AssetForm } from './asset-form';
import { assetBodyOf, assetDraftOf, validateAsset, type AssetBody, type AssetDraft } from './asset-form-model';
import { assetAttributesHelp, assetDetailsHelp, assetMappingsHelp } from './asset-help';

const LIST = { to: '/master-data/assets', label: 'Assets' };
/** opened from a unit's asset list or the plant hierarchy: the band's way back and Cancel return there */
const ORIGINS = [
  { prefix: '/master-data/units', label: 'Production unit' },
  { prefix: '/master-data/hierarchy', label: 'Plant hierarchy' },
];
const EYEBROW = 'Configuration';

interface AssetEditorProps {
  asset: MasterAssetView | null;
  unitId?: string;
  back: RecordListLink;
  /** hears whether the form holds unsaved edits (the band asks before opening another asset) */
  onDirtyChange?: (dirty: boolean) => void;
}

function AssetEditor({ asset, unitId, back, onDirtyChange }: AssetEditorProps) {
  const canWrite = useMasterDataWriter();
  const editor = useRecordEditor<AssetDraft, MasterAssetView, AssetBody, Partial<AssetBody>>({
    source: ASSETS,
    record: asset,
    initial: assetDraftOf(asset, unitId),
    validate: validateAsset,
    toCreate: assetBodyOf,
    toChange: (draft, stored) => changedFields(assetBodyOf(draft), stored),
    kind: 'Asset',
    detailPath: (id) => `/master-data/assets/${id}`,
    list: back,
  });
  useEffect(() => onDirtyChange?.(editor.dirty), [editor.dirty, onDirtyChange]);
  // leaving the record (another asset chosen) leaves nothing unsaved behind
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  return (
    <div className="space-y-4">
      {editor.alert}
      <AssetForm
        draft={editor.draft}
        errors={editor.errors}
        onChange={editor.patch}
        onSave={() => void editor.save()}
        saving={editor.saving}
        dirty={editor.dirty}
        isNew={asset === null}
        readOnly={!canWrite || asset?.retiredAt != null}
        cancelTo={back.to}
      />
      {editor.dialog}
    </div>
  );
}

/** `/master-data/assets/new` (optionally `?unitId=`): no band, nothing is chosen yet (ruling 18). */
function NewAssetPage({ back }: { back: RecordListLink }) {
  const [params] = useSearchParams();
  const canWrite = useMasterDataWriter();
  return (
    <MasterDataLayout title="Create asset" eyebrow={EYEBROW} alsoAllowed={canWrite}>
      <Section framed title="Details" help={assetDetailsHelp({ isNew: true })}>
        <AssetEditor asset={null} unitId={params.get('unitId') ?? ''} back={back} />
      </Section>
    </MasterDataLayout>
  );
}

/** The Details card with Retire / Restore in its head, then the two folded cards (rulings 11, 14, 15). */
function AssetCards({ asset, back, onDirtyChange }: { asset: MasterAssetView; back: RecordListLink; onDirtyChange: (dirty: boolean) => void }) {
  const canWrite = useMasterDataWriter();
  const lifecycle = canWrite ? (
    <LifecycleActions
      source={ASSETS}
      id={asset.id}
      retired={asset.retiredAt !== null}
      kind="asset"
      name={asset.name}
      retireNote="Events and investigations keep this asset; it can no longer be chosen for new records."
    />
  ) : undefined;
  return (
    <>
      <Section framed title="Details" actions={lifecycle} help={assetDetailsHelp({ isNew: false })}>
        <AssetEditor asset={asset} back={back} onDirtyChange={onDirtyChange} />
      </Section>
      <CustomAttributesSection entityType="Asset" entityId={asset.id} canWrite={canWrite} help={assetAttributesHelp()} collapsible defaultOpen={false} />
      <SourceMappingsSection targetId={asset.id} help={assetMappingsHelp()} collapsible defaultOpen={false} />
    </>
  );
}

/**
 * `/master-data/assets/new` and `/master-data/assets/:assetId` (page 47): the eyebrow and "Asset", the object band naming
 * the asset with its way back (`?back=` names the unit or hierarchy page it was opened from), then the cards.
 */
export function AssetDetailPage() {
  const { assetId } = useParams<{ assetId: string }>();
  const canWrite = useMasterDataWriter();
  const query = useRecordDetail<MasterAssetView>(ASSETS, assetId ?? null);
  const asset = query.data ?? null;
  const back = useRecordBack(LIST, ORIGINS);
  const [dirty, setDirty] = useState(false);
  if (!assetId) return <NewAssetPage back={back} />;
  const tabTitle = asset ? `${asset.code} — ${asset.name} · Asset` : 'Asset';
  return (
    <MasterDataLayout title="Asset" eyebrow={EYEBROW} alsoAllowed={canWrite} tabTitle={tabTitle}>
      <AssetBand asset={asset} back={back} failed={query.isError} dirty={dirty} />
      {asset ? (
        <AssetCards key={asset.id} asset={asset} back={back} onDirtyChange={setDirty} />
      ) : query.isError ? (
        <FriendlyErrorAlert error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <DataState state="loading" />
      )}
    </MasterDataLayout>
  );
}
