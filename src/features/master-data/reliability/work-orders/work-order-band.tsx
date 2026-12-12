import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { ObjectSearchSelect, PageBand, type ObjectSearchOption } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useAssetLookup } from '../shared/use-asset-lookup';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

export interface WorkOrderBandProps {
  /** '' = every asset */
  assetId: string;
  /** '' unless the page was opened from a stop's Repair tab */
  eventId: string;
  onChange: (key: 'assetId' | 'eventId', value: string) => void;
}

const EVERY_ASSET = 'Every asset';

/** "Every asset" (emits '') first, then the active assets by code; the field's words for `assetId`. */
function useAssetOptions(assetId: string): { options: ObjectSearchOption[]; text: string } {
  const { assets, isLoading, labelOf } = useAssetLookup();
  const options = [{ value: '', label: EVERY_ASSET }, ...assets.map((asset) => ({ value: asset.id, label: labelOf(asset.id) }))];
  if (!assetId) return { options, text: EVERY_ASSET };
  return { options, text: isLoading ? 'Loading assets…' : labelOf(assetId) };
}

/** Opened from a stop: the way back to its Repair tab and the way out of the stop scope (words unchanged, ruling 4). */
function StopScope({ eventId, onLeave }: { eventId: string; onLeave: () => void }) {
  return (
    <p className="flex min-h-9 flex-wrap items-center gap-2 text-sm" role="status">
      <span>
        Operations of{' '}
        <Link className={cn(LINK_CLASS, 'font-medium')} to={`/events/${eventId}?tab=repair`}>
          one stop
          <ExitGlyph />
        </Link>
      </span>
      <Button type="button" size="sm" variant="ghost" onClick={onLeave}>
        Show every stop
      </Button>
    </p>
  );
}

/**
 * The page's band (page 26 rulings 2–4): the asset search field first, unlabelled and named by its options, then — from
 * a stop's Repair tab — the one-stop scope. Both live in the URL (`assetId`, `eventId`).
 */
export function WorkOrderBand({ assetId, eventId, onChange }: WorkOrderBandProps) {
  const assets = useAssetOptions(assetId);
  return (
    <PageBand label="Operations scope" testId="work-orders-band">
      <ObjectSearchSelect
        mode="single"
        label="Asset"
        allLabel={assets.text}
        options={assets.options}
        selected={[assetId]}
        onChange={(next) => onChange('assetId', next[0] ?? '')}
        testId="work-orders-asset"
      />
      {eventId && <StopScope eventId={eventId} onLeave={() => onChange('eventId', '')} />}
    </PageBand>
  );
}
