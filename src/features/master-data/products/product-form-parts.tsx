import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { FormPart } from '@/features/ux-kit/form-part';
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
 * Create only (page 49 ruling 11, Ask 49.2): "Available to" with its two choices and hints, none preselected. A submit
 * without a choice marks the group with the danger border and "Choose who can use the product.".
 */
export function AvailabilityPart({ value, onChange, error }: AvailabilityPartProps) {
  const errorId = useId();
  return (
    <FormPart title="Available to">
      <div className="space-y-1.5 sm:col-span-2">
        <RadioGroup
          aria-label="Available to"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={value}
          onValueChange={(next) => onChange(next as ProductAvailability)}
          className={cn('rounded-md border border-transparent p-2', error && 'border-destructive')}
        >
          {CHOICES.map((option) => (
            <div key={option} className="flex items-start gap-2">
              <RadioGroupItem id={`availability-${option}`} value={option} className="mt-0.5" />
              <Label htmlFor={`availability-${option}`} className="font-normal">
                {PRODUCT_AVAILABILITY_LABELS[option]}
                <span className="block text-xs text-muted-foreground">{AVAILABILITY_HINT[option]}</span>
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
    </FormPart>
  );
}
