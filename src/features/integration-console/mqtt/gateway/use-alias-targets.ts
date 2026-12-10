import { flattenPages, useV2InfiniteList } from '@/api/v2/queries/use-v2-list';
import type { AssetSummary } from '@/api/v2/queries/assets';
import type { CodeAliasField } from '@/api/v2/types/gateway';
import type { CodeView } from '@/api/v2/types/codes-admin';
import type { ProductView } from '@/api/v2/types/plans';
import type { UnitView } from '@/api/v2/types/units';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface AliasTargets {
  /** the plant codes of the field; null when the field is free text (a shift name, checked by the calendar later) */
  options: Array<{ value: string; label: string }> | null;
  isLoading: boolean;
  error: unknown;
}

interface Coded {
  code: string;
  name: string;
}

const optionsOf = (rows: readonly Coded[]) => rows.map((row) => ({ value: row.code, label: codeNameLabel(row) }));

/**
 * The plant codes an alias may point at, for the chosen field only (one list query, the same keys as the screens that
 * own the lists, so the cache is shared): units, assets, reason codes, products.
 */
export function useAliasTargets(field: CodeAliasField): AliasTargets {
  const units = useV2InfiniteList<UnitView>({ resource: 'units', path: '/units', query: { limit: 500 }, key: {}, enabled: field === 'unit' });
  const assets = useV2InfiniteList<AssetSummary>({ resource: 'assets', path: '/assets', query: { limit: 500, status: 'all', sort: 'name' }, key: { filters: { directory: true } }, enabled: field === 'equipment' });
  const reasons = useV2InfiniteList<CodeView>({ resource: 'codes', path: '/reason-codes', query: { limit: 500 }, key: { filters: { library: 'reason-codes' } }, enabled: field === 'reason' });
  const products = useV2InfiniteList<ProductView>({ resource: 'products', path: '/products', query: { limit: 500 }, key: {}, enabled: field === 'product' });
  const chosen = { unit: units, equipment: assets, reason: reasons, product: products, shift: null }[field];
  if (!chosen) return { options: null, isLoading: false, error: null };
  return { options: optionsOf(flattenPages<Coded>(chosen.data?.pages)), isLoading: chosen.isLoading, error: chosen.error };
}
