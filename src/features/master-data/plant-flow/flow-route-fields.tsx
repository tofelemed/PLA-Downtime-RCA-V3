import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '@/features/plans-profiles-calendars/components/form-field';
import { NativeSelect, type Option } from '@/features/plans-profiles-calendars/components/native-select';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FormPart } from '@/features/ux-kit/form-part';
import type { FlowRouteFormValues } from './plant-flow-form-model';
import { PROPORTIONAL_SUPPLY_TEXT } from './flow-route-text';

const ROLE_OPTIONS: Option[] = [
  { value: 'feed', label: 'Feed (required supply)' },
  { value: 'alternate', label: 'Alternate (can supply on its own)' },
];

export interface FlowRouteFieldsProps {
  values: FlowRouteFormValues;
  set: <K extends keyof FlowRouteFormValues>(key: K, value: FlowRouteFormValues[K]) => void;
  fieldError: (key: string) => string | undefined;
}

/** The part "Route" (page 48 ruling 21): From unit* · To unit*; Role; a feed's share (7.7b). */
export function RouteFields({ values, set, fieldError, unitOptions }: FlowRouteFieldsProps & { unitOptions: Option[] }) {
  return (
    <FormPart title="Route">
      <FormField id="routeFrom" label="From unit (supplies)" error={fieldError('fromUnitId')} required>
        <NativeSelect id="routeFrom" size="form" value={values.fromUnitId} options={unitOptions} placeholder="Choose…" onChange={(v) => set('fromUnitId', v)} />
      </FormField>
      <FormField id="routeTo" label="To unit (is supplied)" error={fieldError('toUnitId')} required>
        <NativeSelect id="routeTo" size="form" value={values.toUnitId} options={unitOptions} placeholder="Choose…" onChange={(v) => set('toUnitId', v)} />
      </FormField>
      <FormField id="routeRole" label="Role" error={fieldError('routeRole')}>
        <NativeSelect id="routeRole" size="form" value={values.routeRole} options={ROLE_OPTIONS} onChange={(v) => set('routeRole', v === 'alternate' ? 'alternate' : 'feed')} />
      </FormField>
      {values.routeRole === 'feed' && (
        // the rule on hover (owner 14 Dec 2026: no hint text under fields)
        <div title={PROPORTIONAL_SUPPLY_TEXT}>
          <FormField id="routeShare" label="Feed share (blank = required feed)" error={fieldError('feedShare')}>
            <DecimalInput id="routeShare" value={values.feedShare} onChange={(v) => set('feedShare', v)} aria-label="Feed share" />
          </FormField>
        </div>
      )}
    </FormPart>
  );
}

/** The part "Buffer between them" (ruling 21): Buffer · Inventory unit; Usable inventory · Downstream draw; the refill rate once a buffer is entered (7.7b); the operating levels. */
export function BufferFields({ values, set, fieldError }: FlowRouteFieldsProps) {
  return (
    <FormPart title="Buffer between them">
      <FormField id="routeBuffer" label="Buffer (optional)" error={fieldError('bufferName')}>
        <Input id="routeBuffer" value={values.bufferName} placeholder="Silo S-1" onChange={(e) => set('bufferName', e.target.value)} />
      </FormField>
      <FormField id="routeUom" label="Inventory unit" error={fieldError('inventoryUom')}>
        <Input id="routeUom" value={values.inventoryUom} onChange={(e) => set('inventoryUom', e.target.value)} />
      </FormField>
      <FormField id="routeUsable" label="Usable inventory" error={fieldError('usableInventory')}>
        <DecimalInput id="routeUsable" value={values.usableInventory} onChange={(v) => set('usableInventory', v)} aria-label="Usable inventory" />
      </FormField>
      <FormField id="routeDraw" label="Downstream draw per hour" error={fieldError('drawRatePerHour')}>
        <DecimalInput id="routeDraw" value={values.drawRatePerHour} onChange={(v) => set('drawRatePerHour', v)} aria-label="Downstream draw per hour" />
      </FormField>
      {(values.usableInventory !== null || values.maxOperatingLevel !== null) && (
        <FormField id="routeRefill" label="Buffer refill rate per hour" error={fieldError('refillRatePerHour')} required>
          <DecimalInput id="routeRefill" value={values.refillRatePerHour} onChange={(v) => set('refillRatePerHour', v)} aria-label="Buffer refill rate per hour" />
        </FormField>
      )}
      <FormField id="routeMin" label="Lowest operating level" error={fieldError('minOperatingLevel')}>
        <DecimalInput id="routeMin" value={values.minOperatingLevel} onChange={(v) => set('minOperatingLevel', v)} aria-label="Lowest operating level" />
      </FormField>
      <FormField id="routeMax" label="Highest operating level" error={fieldError('maxOperatingLevel')}>
        <DecimalInput id="routeMax" value={values.maxOperatingLevel} onChange={(v) => set('maxOperatingLevel', v)} aria-label="Highest operating level" />
      </FormField>
    </FormPart>
  );
}
