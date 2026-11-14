import { useId, useState } from 'react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { FormPart } from '@/features/ux-kit/form-part';
import { PRODUCT_AVAILABILITY_LABELS } from '@/features/ux-kit/labels';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import type { ProductAvailability } from '../api/master-data-types';
import { ActingPlantField } from '../components/acting-plant-field';
import { ReadOnlyField } from '../components/read-only-field';
import { AVAILABILITY_HINT } from './product-help';
import { useOrganizationName } from './use-organization-name';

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

/** An existing product's owner, read-only (ruling 8): the plant, or "Organization: Marun (all plants)" when shared. */
export function OwnerField({ shared }: { shared: boolean }) {
  const organization = useOrganizationName();
  if (!shared) return <ActingPlantField editable={false} />;
  return <ReadOnlyField label="Organization" value={`${organization} (all plants)`} />;
}

/**
 * The form's last part on an existing product (ruling 10, Ask 49.1): "Legacy values", folded, the standard cost as
 * read-only text ("Not set" when empty, else the stored decimal as sent, no currency added).
 */
export function LegacyPart({ standardCost }: { standardCost: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  const Chevron = open ? UiIcon.chevronDown : UiIcon.chevronRight;
  return (
    <fieldset className="min-w-0 border-t pt-4">
      <legend className="float-left w-full p-0">
        <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold">
          <Chevron aria-hidden="true" className="h-4 w-4" />
          Legacy values
        </button>
      </legend>
      {open && (
        <div className="clear-both grid gap-3 pt-2 sm:grid-cols-2">
          <ReadOnlyField label="Standard cost (unconfirmed)" value={standardCost ?? ''} />
        </div>
      )}
    </fieldset>
  );
}
