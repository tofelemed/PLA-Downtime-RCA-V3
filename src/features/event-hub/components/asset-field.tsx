import { FormField } from '@/features/ux-kit/form-field';
import { useAssetOptions } from '../hooks/use-asset-options';
import type { EventFormState } from '../hooks/use-event-form';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { FIELD_WIDTH } from './field-width';

const NO_UNITS: readonly string[] = [];

/**
 * A-1: the asset that stopped, one of the event unit's assets (the asset directory, retired ones marked); closed until a
 * unit is chosen. Whether a source-delivered asset may be replaced is the server's override rule; it answers on save.
 */
export function AssetField({ form }: { form: Pick<EventFormState, 'values' | 'errors' | 'setField'> }) {
  const { values, errors, setField } = form;
  const unitIds = values.unitId ? [values.unitId] : NO_UNITS;
  const assets = useAssetOptions(unitIds);
  const noUnit = !values.unitId;
  return (
    <FormField id="assetId" label="Asset" error={errors.assetId} errorTestId="error-assetId" className={FIELD_WIDTH.select}>
      <select id="assetId" className={FORM_SELECT_CLASS} value={values.assetId} disabled={noUnit} onChange={(e) => setField('assetId', e.target.value)}>
        <option value="">— not recorded —</option>
        {assets.map((asset) => (
          <option key={asset.value} value={asset.value}>
            {asset.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}
