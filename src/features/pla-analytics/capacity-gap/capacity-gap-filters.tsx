import { useMemo, type ReactNode } from 'react';
import { useProducts } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { Label } from '@/components/ui/label';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { formatShortDate, useCalendarPreference, utcToPlantLocal } from '@/lib/dates';
import { unitsSummaryOf } from '../model/band-summary';
import type { CapacityGapFilters as Filters } from './capacity-gap-model';

export interface CapacityGapFiltersProps {
  unitIds: readonly string[];
  filters: Filters;
  onUnits: (unitIds: string[]) => void;
  onFilters: (patch: Partial<Filters>) => void;
  /** the page's exit at the band's far end ("Reports & exports ↗", money roles) */
  end?: ReactNode;
}

/**
 * The Capacity gap band (page 8 rulings 2–4): units and products as the band's search fields (sent when the list
 * closes), then "As of" — the word beside its plant-date field, empty for now — and the exit at the far end. No
 * window, ledger or revision: the page reads approved master data.
 */
/** The band's phone summary (UI review X2): units, products and the time the rates are read, in the fields' words. */
function summaryOf(unitIds: readonly string[], filters: Filters, names: { unit: (id: string) => string; product: (id: string) => string; date: (iso: string) => string }): string {
  const count = filters.productIds.length;
  const products = count === 0 ? 'All products' : count === 1 ? names.product(filters.productIds[0]) : `${count} products`;
  return [unitsSummaryOf(unitIds, names.unit), products, filters.asOf ? `As of ${names.date(filters.asOf)}` : 'As of now'].join(' · ');
}

export function CapacityGapFilters({ unitIds, filters, onUnits, onFilters, end }: CapacityGapFiltersProps) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const products = useProducts();
  const productOptions = useMemo(
    () => flattenPages(products.data?.pages).map((product) => ({ value: product.id, label: product.name })),
    [products.data],
  );
  const summary = summaryOf(unitIds, filters, {
    unit: (id) => env.units.find((unit) => unit.id === id)?.name ?? env.unitName(id),
    product: (id) => productOptions.find((option) => option.value === id)?.label ?? '1 product',
    date: (iso) => formatShortDate(iso, pref),
  });
  return (
    <PageBand label="Capacity gap scope" testId="capacity-gap-filters" end={end} summary={summary}>
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        testId="capacity-filter-units"
        options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
        selected={unitIds}
        onChange={(next) => onUnits([...next].sort())}
      />
      <ObjectSearchSelect
        label="Products"
        allLabel="All products"
        manyLabel={(count) => `${count} products`}
        testId="capacity-filter-products"
        options={productOptions}
        selected={filters.productIds}
        onChange={(next) => onFilters({ productIds: [...next].sort() })}
      />
      <div className="flex items-center gap-2">
        <Label htmlFor="capacity-as-of" className="text-sm font-medium text-muted-foreground">
          As of
        </Label>
        {/* the window controls' plant-date field: typed in the plant format, sized to a date, with its calendar (UI review 8.3) */}
        <DateInput id="capacity-as-of" label="As of" hideLabel compact textEntry calendarPicker={{ fallbackDate: utcToPlantLocal(new Date().toISOString(), env.timezone).slice(0, 10) }} value={filters.asOf} onChange={(asOf) => onFilters({ asOf })} />
      </div>
    </PageBand>
  );
}
