import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { parseCapacityFilters, type CapacityGapFilters as Filters } from './capacity-gap-model';

/**
 * The page's own filters in the URL (`products=`, `asOf=`); units are the shared PLA scope. A change is laid onto the
 * address written last, so a unit picked just before the As of date is kept (filter race).
 */
export function useCapacityFilters(): [Filters, (patch: Partial<Filters>) => void] {
  const [params, setParams] = useLatestSearchParams();
  const filters = parseCapacityFilters(params);
  const setFilters = (patch: Partial<Filters>) =>
    setParams(
      (latest) => {
        const next = { ...parseCapacityFilters(latest), ...patch };
        const search = new URLSearchParams(latest);
        if (next.productIds.length > 0) search.set('products', next.productIds.join(','));
        else search.delete('products');
        if (next.asOf) search.set('asOf', next.asOf);
        else search.delete('asOf');
        return search;
      },
      { replace: true },
    );
  return [filters, setFilters];
}
