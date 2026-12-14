import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { PRODUCT_AVAILABILITY_LABELS } from '@/features/ux-kit/labels';
import { cn } from '@/lib/utils';
import type { ProductAvailability } from '../api/master-data-types';
import { AVAILABILITY_HINT } from './product-help';

const CHOICES = Object.keys(PRODUCT_AVAILABILITY_LABELS) as ProductAvailability[];

export interface AvailabilityPartProps {
  value: ProductAvailability | '';
  onChange: (value: ProductAvailability) => void;
  error?: string;
}

/**
 * Create only (page 49 ruling 11, Ask 49.2): "Available to" with its two choices, none preselected; what each means on
 * hover (owner 14 Dec 2026: no hint text under fields). A save without a choice marks the group with the danger border
 * and "Choose who can use the product.".
 */
export function AvailabilityPart({ value, onChange, error }: AvailabilityPartProps) {
  const errorId = useId();
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1 text-sm font-medium">Available to</legend>
      <div className="space-y-1.5">
        <RadioGroup
          aria-label="Available to"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={value}
          onValueChange={(next) => onChange(next as ProductAvailability)}
          className={cn('inline-flex flex-col gap-2 rounded-md border border-transparent p-2', error && 'border-destructive')}
        >
          {CHOICES.map((option) => (
            <div key={option} className="flex items-center gap-2" title={AVAILABILITY_HINT[option]}>
              <RadioGroupItem id={`availability-${option}`} value={option} />
              <Label htmlFor={`availability-${option}`} className="font-normal">
                {PRODUCT_AVAILABILITY_LABELS[option]}
              </Label>
            </div>
          ))}
        </RadioGroup>
        {error && (
          <p id={errorId} className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </fieldset>
  );
}
