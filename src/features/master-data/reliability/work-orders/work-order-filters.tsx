import { Link } from 'react-router-dom';
import { ObjectSearchSelect, type ObjectSearchOption } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { ActionIcon } from '@/lib/icons';
import { useAssetLookup } from '../shared/use-asset-lookup';
import { stopRepairHref } from './work-order-names';

export interface WorkOrderFiltersProps {
  /** '' = every asset */
  assetId: string;
  /** '' unless the page was opened from a stop's Repair tab */
  eventId: string;
  onChange: (key: 'assetId' | 'eventId', value: string) => void;
}

const EVERY_ASSET = 'Every asset';
const CHIP_CLASS = 'inline-flex h-7 items-center gap-1 rounded-full border bg-muted pl-2.5 pr-1 text-xs font-medium';

/** "Every asset" (emits '') first, then the active assets by code; the field's words for `assetId`. */
function useAssetOptions(assetId: string): { options: ObjectSearchOption[]; text: string } {
  const { assets, isLoading, labelOf } = useAssetLookup();
  const options = [{ value: '', label: EVERY_ASSET }, ...assets.map((asset) => ({ value: asset.id, label: labelOf(asset.id) }))];
  if (!assetId) return { options, text: EVERY_ASSET };
  return { options, text: isLoading ? 'Loading assets…' : labelOf(assetId) };
}

/** Opened from a stop: "One stop ↗" back to its Repair tab, "×" leaves the stop scope (every stop again). */
function StopChip({ eventId, onLeave }: { eventId: string; onLeave: () => void }) {
  return (
    <span className={CHIP_CLASS} role="status" data-testid="work-orders-stop">
      <Link className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" to={stopRepairHref(eventId)}>
        One stop
        <ExitGlyph />
      </Link>
      <button type="button" onClick={onLeave} aria-label="Show every stop" title="Show every stop" className="grid h-5 w-5 place-items-center rounded-full hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ActionIcon.close className="h-3.5 w-3.5" aria-hidden />
      </button>
    </span>
  );
}

/**
 * The Operations card's filters, in its head after the title (owner 14 Dec 2026, search first): the asset search field,
 * unlabelled and named by its options, then — from a stop's Repair tab — the one-stop chip. Both live in the URL
 * (`assetId`, `eventId`).
 */
export function WorkOrderFilters({ assetId, eventId, onChange }: WorkOrderFiltersProps) {
  const assets = useAssetOptions(assetId);
  return (
    <>
      <ObjectSearchSelect
        mode="single"
        label="Asset"
        allLabel={assets.text}
        options={assets.options}
        selected={[assetId]}
        onChange={(next) => onChange('assetId', next[0] ?? '')}
        testId="work-orders-asset"
      />
      {eventId && <StopChip eventId={eventId} onLeave={() => onChange('eventId', '')} />}
    </>
  );
}
