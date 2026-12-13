import type { ProductionEventView } from '@/api/v2/types/events';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import type { EventFormState } from '../hooks/use-event-form';
import type { SourceOverrides } from '../hooks/use-source-overrides';
import { SCHEDULE_CLASSES } from '../model/event-filters';
import { ImpactSection } from './impact-section';
import { OeeComponentField } from './oee-component-field';
import { PlantTimeField } from './plant-time-field';
import { SectionOverride } from './section-override';
import { SourceOwnedField } from './source-owned-field';
import { FIELD_WIDTH } from './field-width';
import { StepSection } from './step-section';

export interface ClassificationPartProps {
  form: EventFormState;
  mode: 'create' | 'edit';
  event: ProductionEventView | null;
  overrides: SourceOverrides;
}

/** The source-owned fields of this section, unlocked together by its one Override. */
const OWNED = ['scheduleClass', 'impactMode'] as const;

/**
 * The section "Classification" (page 31 rulings 5, 12, 13): schedule class and OEE component ("— from the reason code —"
 * on a new event and, on edit, only while the stored value is empty), the impact, and a planned stop's approved end.
 */
export function ClassificationPart({ form, mode, event, overrides }: ClassificationPartProps) {
  const { values, errors, setField } = form;
  // an isolated field render (tests) has no draft: the values are the start
  const initial = form.draft?.initial ?? values;
  const offerClass = mode === 'create' || initial.scheduleClass === '';
  return (
    <StepSection title="Classification" action={<SectionOverride fields={OWNED} overrides={overrides} />} testId="part-classification">
      <SourceOwnedField fields={['scheduleClass']} overrides={overrides}>
        <FormField id="scheduleClass" label="Schedule class" error={errors.scheduleClass} errorTestId="error-scheduleClass" className={FIELD_WIDTH.select}>
          <select id="scheduleClass" className={FORM_SELECT_CLASS} value={values.scheduleClass} onChange={(e) => setField('scheduleClass', e.target.value)}>
            {(offerClass || values.scheduleClass === '') && <option value="">— from the reason code —</option>}
            {SCHEDULE_CLASSES.map((value) => <option key={value} value={value}>{labelOf(SCHEDULE_CLASS_LABELS, value)}</option>)}
          </select>
        </FormField>
      </SourceOwnedField>
      <OeeComponentField form={form} offerEmpty={mode === 'create' || initial.oeeComponent === ''} />
      <ImpactSection form={form} overrides={overrides} event={event} />
      {values.physicalType === 'downtime' && values.scheduleClass === 'planned' && <PlantTimeField field="plannedEndLocal" label="Approved planned end" form={form} />}
    </StepSection>
  );
}
