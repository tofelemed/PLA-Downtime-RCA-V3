import { useMemo } from 'react';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** The plant's units (v2, FE-09) a signal can belong to, as "Name · CODE" choices. */
export function useSignalUnits(): { options: Array<{ value: string; label: string }>; isLoading: boolean } {
  const units = useUnits();
  return useMemo(() => {
    const options = flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: codeNameLabel(unit) }));
    return { options, isLoading: units.isLoading };
  }, [units.data, units.isLoading]);
}
