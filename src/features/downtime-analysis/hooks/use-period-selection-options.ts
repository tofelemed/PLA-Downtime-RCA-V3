import { useMemo } from 'react';
import { useCrews } from '@/api/v2/queries/calendars';
import { useProducts } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ObjectSearchOption } from '@/features/ux-kit/band';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { useShiftOptions } from '../model/use-shift-options';

export interface PeriodSelectionOptions {
  products: ObjectSearchOption[];
  shifts: ObjectSearchOption[];
  crews: ObjectSearchOption[];
}

const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);

/** The choices of the band's product, shift and crew fields (also named in the band's phone summary). */
export function usePeriodSelectionOptions(): PeriodSelectionOptions {
  const products = useProducts().data?.pages;
  const crews = useCrews().data?.pages;
  const shifts = useShiftOptions();
  return useMemo(
    () => ({
      products: flattenPages(products).map((p) => ({ value: p.id, label: codeNameLabel(p) })).sort(byLabel),
      crews: flattenPages(crews).map((c) => ({ value: c.id, label: c.name })).sort(byLabel),
      shifts,
    }),
    [products, crews, shifts],
  );
}
