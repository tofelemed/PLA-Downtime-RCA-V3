import { Link, useNavigate } from 'react-router-dom';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import type { MasterAssetView } from '../api/master-data-types';
import { ASSETS } from '../api/record-resource';
import { LifecycleActions } from '../components/lifecycle-actions';
import { RecordStatusBadge } from '../components/record-status-badge';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { mayLeave } from '../hooks/may-leave';
import type { RecordListLink } from '../hooks/record-save-result';
import { useAssetLookup } from '../reliability/shared/use-asset-lookup';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** The band's way back, flat with ↗ (owner band pattern): "Assets", or the unit / hierarchy page the asset was opened from. */
const EXIT_CLASS = 'text-sm font-medium text-primary hover:underline';

export interface AssetBandProps {
  /** null while the asset loads or when it cannot be read: the band stays with its way back */
  asset: MasterAssetView | null;
  /** the page's way back as it was opened (`useRecordBack`) */
  back: RecordListLink;
  /** the asset could not be read */
  failed?: boolean;
  /** the Details form holds unsaved edits: choosing another asset asks first (ruling 17) */
  dirty?: boolean;
}

/** An option of the field: "EXT1-Main — Main drive and gearbox" (a retired asset is not in the list but keeps its name). */
const assetLabel = (asset: Pick<MasterAssetView, 'code' | 'name'>) => codeNameLabel(asset);

const RETIRE_NOTE = 'Events and investigations keep this asset; it can no longer be chosen for new records.';

/** The field shows the asset's name; its code is in the Details card (owner D27, UI review 46.5). */
function fieldText(asset: MasterAssetView | null, failed: boolean): string {
  if (asset) return asset.name;
  return failed ? 'Asset not loaded' : 'Loading asset…';
}

/** The plant's active assets as the band field's options; choosing one opens its page with the same `back`. */
function AssetField({ asset, failed, dirty }: { asset: MasterAssetView | null; failed: boolean; dirty: boolean }) {
  const navigate = useNavigate();
  const [params] = useLatestSearchParams();
  const { assets } = useAssetLookup();
  const options = assets.map((entry) => ({ value: entry.id, label: assetLabel(entry) }));
  const text = fieldText(asset, failed);
  const open = async (id: string | undefined) => {
    if (!id || id === asset?.id || !(await mayLeave(dirty))) return;
    const back = params.get('back');
    navigate(`/master-data/assets/${id}${back ? `?back=${encodeURIComponent(back)}` : ''}`);
  };
  return (
    <ObjectSearchSelect
      mode="single"
      label="Asset"
      allLabel={text}
      selectedLabel={asset ? text : undefined}
      options={options}
      selected={asset ? [asset.id] : []}
      onChange={(next) => void open(next[0])}
      testId="asset-band-field"
    />
  );
}

/** Retire / Restore (writers) and the flat way back, at the band's far end as on the unit page (owner D27). */
function BandEnd({ asset, back }: Pick<AssetBandProps, 'asset' | 'back'>) {
  const canWrite = useMasterDataWriter();
  return (
    <>
      {asset && canWrite && <LifecycleActions source={ASSETS} id={asset.id} retired={asset.retiredAt !== null} kind="asset" name={asset.name} retireNote={RETIRE_NOTE} />}
      <Link to={back.to} className={EXIT_CLASS}>
        {back.label}
        <ExitGlyph />
      </Link>
    </>
  );
}

/**
 * The asset page's band (page 47 rulings 10, 16; owner D27): the asset field (its name) first, then its Active / Retired
 * badge, and at the far end Retire / Restore and the way back. No steppers: a register has no newer or older. Below
 * 640 px it folds to "<name> · <status>".
 */
export function AssetBand({ asset, back, failed = false, dirty = false }: AssetBandProps) {
  const status = asset ? (asset.retiredAt !== null ? 'Retired' : 'Active') : null;
  const summary = [fieldText(asset, failed), status].filter(Boolean).join(' · ');
  return (
    <PageBand label="Asset" summary={summary} end={<BandEnd asset={asset} back={back} />} testId="asset-band">
      <AssetField asset={asset} failed={failed} dirty={dirty} />
      {asset && (
        // centred on the 40 px field, not on the band's bottom line (UI review 46.8)
        <span className="self-center" data-testid="record-badge">
          <RecordStatusBadge retired={asset.retiredAt !== null} />
        </span>
      )}
    </PageBand>
  );
}
