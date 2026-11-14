import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { hasLeaveHost, requestLeave } from '@/features/ux-kit/leave-confirmation';
import { DEFAULT_UNSAVED_MESSAGE } from '@/features/ux-kit/use-unsaved-changes-guard';
import type { MasterAssetView } from '../api/master-data-types';
import { RecordStatusBadge } from '../components/record-status-badge';
import type { RecordListLink } from '../hooks/record-save-result';
import { useAssetLookup } from '../reliability/shared/use-asset-lookup';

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

/** "EXT1-Main — Main drive and gearbox", the record's own words (a retired asset is not in the list but keeps its name). */
const assetLabel = (asset: Pick<MasterAssetView, 'code' | 'name'>) => `${asset.code} — ${asset.name}`;

function fieldText(asset: MasterAssetView | null, failed: boolean): string {
  if (asset) return assetLabel(asset);
  return failed ? 'Asset not loaded' : 'Loading asset…';
}

/** The app's unsaved-changes question (its dialog, else the browser's) before the band opens another asset. */
async function mayLeave(dirty: boolean): Promise<boolean> {
  if (!dirty) return true;
  return hasLeaveHost() ? requestLeave(DEFAULT_UNSAVED_MESSAGE) : window.confirm(DEFAULT_UNSAVED_MESSAGE);
}

/** The plant's active assets as the band field's options; choosing one opens its page with the same `back`. */
function AssetField({ asset, failed, dirty }: { asset: MasterAssetView | null; failed: boolean; dirty: boolean }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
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

/**
 * The asset page's band (page 47 rulings 10, 16): the asset field first, then its Active / Retired badge, and the way back
 * at the far end. No steppers: a register has no newer or older. Below 640 px it folds to "<asset> · <status>".
 */
export function AssetBand({ asset, back, failed = false, dirty = false }: AssetBandProps) {
  const status = asset ? (asset.retiredAt !== null ? 'Retired' : 'Active') : null;
  const summary = [fieldText(asset, failed), status].filter(Boolean).join(' · ');
  const exit = (
    <Link to={back.to} className={EXIT_CLASS}>
      {back.label}
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Asset" summary={summary} end={exit} testId="asset-band">
      <AssetField asset={asset} failed={failed} dirty={dirty} />
      {asset && <RecordStatusBadge retired={asset.retiredAt !== null} />}
    </PageBand>
  );
}
