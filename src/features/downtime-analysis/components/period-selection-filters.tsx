import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { usePeriodSelectionOptions } from '../hooks/use-period-selection-options';
import type { DowntimeFilters } from '../model/downtime-filters';

/** A fixed width on the band's filters line (page 13 F2): three fields, the class, trend and checkbox fit one row at 1440. */
const FIELD_WIDTH = 'sm:w-40';

export interface PeriodSelectionFiltersProps {
  filters: DowntimeFilters;
  onChange: (patch: Partial<DowntimeFilters>) => void;
}

/**
 * Product, shift and crew filters of the Downtime pages (page 13 ruling 4): the band's search field each — "All
 * products", "2 products" or the one name — applied when the list closes. The server keeps only the periods that ran
 * one of the products, or of the chosen shifts or crews, for the summary and every breakdown.
 */
export function PeriodSelectionFilters({ filters, onChange }: PeriodSelectionFiltersProps) {
  const options = usePeriodSelectionOptions();
  return (
    <>
      <ObjectSearchSelect
        label="Products"
        allLabel="All products"
        manyLabel={(count) => `${count} products`}
        testId="filter-products"
        widthClass={FIELD_WIDTH}
        options={options.products}
        selected={filters.productIds}
        onChange={(productIds) => onChange({ productIds: [...productIds].sort() })}
      />
      <ObjectSearchSelect
        label="Shifts"
        allLabel="All shifts"
        manyLabel={(count) => `${count} shifts`}
        testId="filter-shifts"
        widthClass={FIELD_WIDTH}
        options={options.shifts}
        selected={filters.shiftNames}
        onChange={(shiftNames) => onChange({ shiftNames: [...shiftNames].sort() })}
      />
      <ObjectSearchSelect
        label="Crews"
        allLabel="All crews"
        manyLabel={(count) => `${count} crews`}
        testId="filter-crews"
        widthClass={FIELD_WIDTH}
        options={options.crews}
        selected={filters.crewIds}
        onChange={(crewIds) => onChange({ crewIds: [...crewIds].sort() })}
      />
    </>
  );
}
