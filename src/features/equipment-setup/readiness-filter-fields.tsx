import { useState } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { useSelectClass } from '@/features/pla-analytics/components/filter-classes';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import type { ReadinessFilters } from './readiness-model';
import { ReadinessWindowField } from './readiness-window-field';
import { useProductOptions } from './use-product-options';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

export interface ReadinessFilterFieldsProps {
  filters: ReadinessFilters;
  onChange: (filters: ReadinessFilters) => void;
  timezone: string;
  /** a window out of order or longer than 31 days: said beside the window fields */
  windowError: string | null;
}

type FieldProps = Pick<ReadinessFilterFieldsProps, 'filters' | 'onChange'>;

function ProductField({ filters, onChange }: FieldProps) {
  const selectClass = useSelectClass();
  const products = useProductOptions();
  const selectedUnavailable = filters.productId && !products.items.some((product) => product.id === filters.productId);
  return (
    <>
      <select
        aria-label="Product grade"
        className={`${selectClass} w-auto max-w-[16rem]`}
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

/** The operating mode must match the production profile: said on hover; applied when the field is left (as before). */
const MODE_RULE = 'Must match the production profile. Applied when you leave this field.';

/** A text field has no options to name it, so it keeps its label, beside it. */
function ModeField({ filters, onChange }: FieldProps) {
  const [modeDraft, setModeDraft] = useState(filters.operatingMode);
  return (
    <div className="flex items-center gap-2" title={MODE_RULE}>
      <Label htmlFor="readiness-mode" className="whitespace-nowrap text-[13px] font-normal text-muted-foreground">Mode</Label>
      <Input
        id="readiness-mode"
        aria-label="Operating mode"
        className="w-28"
        value={modeDraft}
        maxLength={64}
        onChange={(event) => setModeDraft(event.target.value)}
        onBlur={() => onChange({ ...filters, operatingMode: modeDraft.trim() || 'normal' })}
      />
    </div>
  );
}

/**
 * Product, operating mode and window of the readiness checks, in the readiness card's head (owner 14 Dec 2026): the
 * product named by its options, the window's days picked from a calendar, 32 px controls sized to their content.
 */
export function ReadinessFilterFields({ filters, onChange, timezone, windowError }: ReadinessFilterFieldsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="readiness-filters">
      <ProductField filters={filters} onChange={onChange} />
      <ModeField filters={filters} onChange={onChange} />
      <ReadinessWindowField range={filters.range} timeZone={timezone} onChange={(range) => onChange({ ...filters, range })} error={windowError} />
    </div>
  );
}
