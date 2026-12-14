import { useCallback, useMemo } from 'react';
import { useAssetLookup } from '../shared/use-asset-lookup';

/** The words of an asset the active list does not hold (retired, or of another plant). */
const NOT_LISTED = 'Asset not in the active list';

export interface StandbyAssets {
  /** "Standby feed pump · P-101B": dialogs, confirmations and the stacked phone rows */
  labelOf: (id: string) => string;
  /** "P-101B": the Asset column (owner 14 Dec 2026: code and name in their own cells) */
  codeOf: (id: string) => string;
  /** "Standby feed pump": the Name column; '' when the asset is not listed */
  nameOf: (id: string) => string;
}

/** The plant's active assets as the standby tables name them: the code, the name, or both in one label. */
export function useStandbyAssets(): StandbyAssets {
  const { assets, labelOf } = useAssetLookup();
  const byId = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets]);
  const codeOf = useCallback((id: string) => byId.get(id)?.code ?? NOT_LISTED, [byId]);
  const nameOf = useCallback((id: string) => byId.get(id)?.name ?? '', [byId]);
  return { labelOf: (id: string) => labelOf(id), codeOf, nameOf };
}
