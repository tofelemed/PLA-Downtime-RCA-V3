import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * The unit in the address (`?unitId=`, page 38 ruling 2): read on load, so the approvals inbox's deep link opens its
 * unit, and written (replace) on a change; the first unit when none is asked for.
 */
export function useUnitParam(firstUnitId: string): { unitId: string; setUnitId: (unitId: string) => void } {
  const [params, setParams] = useLatestSearchParams();
  const setUnitId = (unitId: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('unitId', unitId);
      return next;
    }, { replace: true });
  return { unitId: params.get('unitId') || firstUnitId, setUnitId };
}
