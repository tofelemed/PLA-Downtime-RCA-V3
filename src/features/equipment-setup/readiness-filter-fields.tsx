import { useState } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { SELECT_CLASS } from '@/features/pla-analytics/components/filter-classes';
import { DateRangeInput } from '@/features/ux-kit/date-inputs';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import type { ReadinessFilters } from './readiness-model';
import { useProductOptions } from './use-product-options';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface ReadinessFilterFieldsProps {
  filters: ReadinessFilters;
  onChange: (filters: ReadinessFilters) => void;
  timezone: string;
  /** a window out of order or longer than 31 days: the window field's danger border and this text under it */
  windowError: string | null;
}

type FieldProps = Pick<ReadinessFilterFieldsProps, 'filters' | 'onChange'>;

function ProductField({ filters, onChange }: FieldProps) {
  const products = useProductOptions();
  const selectedUnavailable = filters.productId && !products.items.some((product) => product.id === filters.productId);
  return (
    <>
      <select
        aria-label="Product grade"
        className={`${SELECT_CLASS} w-full sm:w-72`}
        value={filters.productId}
        disabled={products.isLoading}
        onChange={(event) => onChange({ ...filters, productId: event.target.value })}
      >
        <option value="">Choose a product grade</option>
        {selectedUnavailable && <option value={filters.productId}>Previously selected product (unavailable)</option>}
        {products.items.map((product) => <option key={product.id} value={product.id}>{codeNameLabel(product)}</option>)}
      </select>
      {products.isError && <FriendlyErrorAlert error={products.error} onRetry={() => void products.refetch()} />}
    </>
  );
}

/** A text field has no options to name it, so it keeps its label, beside it; applied when the field is left (as today). */
function ModeField({ filters, onChange }: FieldProps) {
  const [modeDraft, setModeDraft] = useState(filters.operatingMode);
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="readiness-mode" className="whitespace-nowrap">Operating mode</Label>
      <Input
        id="readiness-mode"
        className="w-40"
        value={modeDraft}
        maxLength={64}
        onChange={(event) => setModeDraft(event.target.value)}
        onBlur={() => onChange({ ...filters, operatingMode: modeDraft.trim() || 'normal' })}
      />
    </div>
  );
}

/**
 * Product, operating mode and window of the readiness checks, the band's line 2 (page 43 ruling 3): the product named by
 * its options, the window showing the dates in force (typed in the plant date format, the plant calendar beside each
 * day), 36 px band controls.
 */
export function ReadinessFilterFields({ filters, onChange, timezone, windowError }: ReadinessFilterFieldsProps) {
  return (
    <div className="contents" data-testid="readiness-filters">
      <ProductField filters={filters} onChange={onChange} />
      <ModeField filters={filters} onChange={onChange} />
      <DateRangeInput
        label="Window"
        timeZone={timezone}
        value={filters.range}
        onChange={(range) => onChange({ ...filters, range })}
        toLabel="To"
        textEntry
        calendarPicker
        toolbar
        hideFieldLabels
        error={windowError}
      />
    </div>
  );
}
