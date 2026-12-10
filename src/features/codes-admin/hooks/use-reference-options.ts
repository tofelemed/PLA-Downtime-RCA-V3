import { useCodeList } from '@/api/v2/queries/codes-admin';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useUnits } from '@/api/v2/queries/units';
import type { RuleReference } from '@/api/v2/types/rules';
import { useAssetLookup } from '@/features/master-data/reliability/shared/use-asset-lookup';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface Option {
  value: string;
  label: string;
}

/**
 * Picker options for reference fields of a rule (tenant records by id), each named "Name · CODE": assets come from the
 * plant's active asset list (page 50 ruling 27), so nobody types a record id; the stored value stays the id.
 */
export function useReferenceOptions(): Record<RuleReference, Option[] | null> {
  const units = useUnits();
  const reasons = useCodeList('reason-codes', {});
  const impacts = useCodeList('impact-codes', {});
  const assets = useAssetLookup();
  const label = (code: { code: string; name: string }) => codeNameLabel(code);
  return {
    unit: flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: unit.name })),
    reason_code: reasons.items.filter((code) => code.active).map((code) => ({ value: code.id, label: label(code) })),
    impact_code: impacts.items.filter((code) => code.active).map((code) => ({ value: code.id, label: label(code) })),
    asset: assets.assets.map((asset) => ({ value: asset.id, label: label(asset) })),
  };
}
