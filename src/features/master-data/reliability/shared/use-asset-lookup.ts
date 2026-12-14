import { useCallback, useMemo } from 'react';
import type { MasterAssetView } from '../../api/master-data-types';
import { ASSETS } from '../../api/record-resource';
import { useRecordLookup } from '../../api/use-record-queries';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** An asset's code and name for two table cells ("—" without an asset). */
export interface AssetParts {
  code: string;
  name: string;
}

/** Native select styling of the reliability forms (matches the shadcn inputs). */
export const SELECT_CLASS = 'h-8 w-full rounded-md border border-input bg-background px-2 text-[13px] max-md:h-10';

/** Active assets of the plant by code (every page followed), `name · code` of an id, and its code and name apart. */
export function useAssetLookup() {
  const lookup = useRecordLookup<MasterAssetView>(ASSETS, { status: 'active', sort: 'code' });
  const byId = useMemo(() => new Map(lookup.items.map((a) => [a.id, a])), [lookup.items]);
  const labelOf = useCallback((id: string | null) => {
    if (!id) return '—';
    const asset = byId.get(id);
    return asset ? codeNameLabel(asset) : 'Asset not in the active list';
  }, [byId]);
  // code and name in their own cells (owner 14 Dec 2026: one value per cell); a retired asset keeps its absence in words
  const partsOf = useCallback((id: string | null): AssetParts => {
    const asset = id ? byId.get(id) : undefined;
    if (asset) return { code: asset.code, name: asset.name };
    return { code: '—', name: id ? 'Asset not in the active list' : '—' };
  }, [byId]);
  return { assets: lookup.items, isLoading: lookup.isLoading, labelOf, partsOf };
}
