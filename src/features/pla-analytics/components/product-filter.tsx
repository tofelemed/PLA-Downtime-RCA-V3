import { useMemo } from 'react';
import { useProducts } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface ProductFilterProps {
  /** drawn only when true (the pages whose reports keep only the chosen products' lines) */
  shown?: boolean;
  selected: readonly string[] | undefined;
  onChange: (productIds: string[]) => void;
}

/**
 * The band's product field (5.8, F11): the plant's products and the organisation grades it enabled (5.3a), "All
 * products" until one is chosen. The loss tree and loss value then keep only the chosen products' lines (server-side).
 */
export function ProductFilter({ shown, ...props }: ProductFilterProps) {
  return shown ? <ProductField {...props} /> : null;
}

function ProductField({ selected = [], onChange }: Omit<ProductFilterProps, 'shown'>) {
  const pages = useProducts().data?.pages;
  const options = useMemo(
    () => flattenPages(pages).map((p) => ({ value: p.id, label: codeNameLabel(p) })).sort((a, b) => a.label.localeCompare(b.label)),
    [pages],
  );
  return (
    <ObjectSearchSelect
      label="Products"
      allLabel="All products"
      manyLabel={(count) => `${count} products`}
      testId="filter-products"
      options={options}
      selected={[...selected]}
      onChange={(productIds) => onChange([...productIds].sort())}
    />
  );
}
