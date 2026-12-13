import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { useAssetOptions } from '../hooks/use-asset-options';
import type { EventFormField, EventFormValues, FieldErrors } from '../model/event-form';
import { useEventHubEnv } from '../use-event-hub-env';
import { FIELD_WIDTH } from './field-width';

interface OriginForm {
  values: EventFormValues;
  errors: FieldErrors;
  setField: (field: EventFormField, value: string) => void;
}

/**
 * SME D3: which unit or asset caused the stop — e.g. the extruder starved by a reactor trip. The stop stays
 * in this unit's availability (code it external); the origin links the cause. Downtime only; the fields of the section
 * "Origin" (page 31 ruling 15), wired through the shared field (ruling 18).
 */
export function OriginFields({ form }: { form: OriginForm }) {
  const { values, errors, setField } = form;
  const env = useEventHubEnv();
  const assets = useAssetOptions(values.originUnitId ? [values.originUnitId] : []);
  if (values.physicalType !== 'downtime') return null;
  const chooseUnit = (unitId: string) => {
    setField('originUnitId', unitId);
    setField('originAssetId', '');
  };
  return (
    <>
      <FormField id="originUnitId" label="Caused by unit" error={errors.originUnitId} className={FIELD_WIDTH.select}>
        <select id="originUnitId" className={FORM_SELECT_CLASS} value={values.originUnitId} onChange={(e) => chooseUnit(e.target.value)}>
          <option value="">This unit</option>
          {env.units.filter((unit) => unit.id !== values.unitId).map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
        </select>
      </FormField>
      <FormField id="originAssetId" label="Caused by asset" error={errors.originAssetId} className={FIELD_WIDTH.select}>
        <select id="originAssetId" className={FORM_SELECT_CLASS} value={values.originAssetId} onChange={(e) => setField('originAssetId', e.target.value)}>
          <option value="">— not known —</option>
          {assets.map((asset) => <option key={asset.value} value={asset.value}>{asset.label}</option>)}
        </select>
      </FormField>
    </>
  );
}
