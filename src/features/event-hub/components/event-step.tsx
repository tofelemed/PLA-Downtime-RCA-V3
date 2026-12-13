import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { PHYSICAL_TYPES } from '../model/event-filters';
import { useEventHubEnv } from '../use-event-hub-env';
import { AssetField } from './asset-field';
import { SectionOverride } from './section-override';
import { SourceOwnedField } from './source-owned-field';
import { FIELD_WIDTH } from './field-width';
import { StepSection } from './step-section';
import type { StepPartProps } from './step-part';

/** The source-owned fields of this step, unlocked together by its one Override. */
const OWNED = ['physicalType', 'assetId'] as const;

/** Step 1 "Event" (owner 13 Dec 2026: unit, type and asset first): the unit on a new event only, the type and the asset. */
export function EventStep({ form, mode, overrides }: StepPartProps) {
  const env = useEventHubEnv();
  const { values, errors, setField } = form;
  const chooseUnit = (unitId: string) => {
    setField('unitId', unitId);
    setField('assetId', '');
  };
  return (
    <StepSection title="Event" action={<SectionOverride fields={OWNED} overrides={overrides} />} testId="part-event">
      {mode === 'create' && (
        <FormField id="unitId" label="Unit" error={errors.unitId} errorTestId="error-unitId" required className={FIELD_WIDTH.select}>
          <select id="unitId" className={FORM_SELECT_CLASS} value={values.unitId} onChange={(e) => chooseUnit(e.target.value)}>
            <option value="">— choose —</option>
            {env.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </select>
        </FormField>
      )}
      <SourceOwnedField fields={['physicalType']} overrides={overrides}>
        <FormField id="physicalType" label="Type" error={errors.physicalType} errorTestId="error-physicalType" className={FIELD_WIDTH.select}>
          <select id="physicalType" className={FORM_SELECT_CLASS} value={values.physicalType} onChange={(e) => setField('physicalType', e.target.value)}>
            {PHYSICAL_TYPES.map((type) => <option key={type} value={type}>{labelOf(PHYSICAL_TYPE_LABELS, type)}</option>)}
          </select>
        </FormField>
      </SourceOwnedField>
      <SourceOwnedField fields={['assetId']} overrides={overrides}>
        <AssetField form={form} />
      </SourceOwnedField>
    </StepSection>
  );
}
