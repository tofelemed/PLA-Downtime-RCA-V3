import { PRODUCTS } from '@/features/master-data/api/record-resource';
import { useRecordLookup } from '@/features/master-data/api/use-record-queries';
import type { MasterProductView } from '@/features/master-data/api/master-data-types';

/**
 * The active product grades by code: one lookup the band's product field and its phone summary share (same query key);
 * `enabled` false while no unit is chosen, so the guide asks for products only with a unit.
 */
export function useProductOptions(enabled = true) {
  return useRecordLookup<MasterProductView>(PRODUCTS, { status: 'active', sort: 'code' }, enabled);
}
