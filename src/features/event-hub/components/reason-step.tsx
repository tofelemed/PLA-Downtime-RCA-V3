import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/features/ux-kit/form-field';
import { ReasonFields } from './reason-fields';
import { SectionOverride } from './section-override';
import { SourceOwnedField } from './source-owned-field';
import { FIELD_WIDTH } from './field-width';
import { StepSection } from './step-section';
import type { StepPartProps } from './step-part';
import { CodingVerifiedLine } from './verification-line';

const DESCRIPTION_OWNED = ['description'] as const;

/** "Description" and, on edit, the optional reason for the change, kept with the revision. */
function DescriptionSection({ form, mode, overrides }: StepPartProps) {
  const { values, errors, setField } = form;
  return (
    <StepSection title="Description" action={<SectionOverride fields={DESCRIPTION_OWNED} overrides={overrides} />} testId="part-description">
      <SourceOwnedField fields={DESCRIPTION_OWNED} overrides={overrides}>
        <FormField id="description" label="Description" error={errors.description} errorTestId="error-description" className={FIELD_WIDTH.text}>
          <Textarea id="description" value={values.description} maxLength={4000} rows={3} onChange={(e) => setField('description', e.target.value)} />
        </FormField>
      </SourceOwnedField>
      {mode === 'edit' && (
        <FormField id="changeReason" label="Reason for the change (optional)" error={errors.changeReason} errorTestId="error-changeReason" className={FIELD_WIDTH.text}>
          <Textarea id="changeReason" value={values.changeReason} maxLength={1000} rows={2} onChange={(e) => setField('changeReason', e.target.value)} />
        </FormField>
      )}
    </StepSection>
  );
}

/** Step 4 "Reason": the reason code (or the split), the coding note, investigation pending; then the description. */
export function ReasonStep(props: StepPartProps) {
  const { form, mode, event } = props;
  return (
    <div className="space-y-4">
      <StepSection title="Reason" glyph={mode === 'edit' ? <CodingVerifiedLine event={event} /> : null} testId="part-coding">
        <ReasonFields form={form} event={event} />
      </StepSection>
      <DescriptionSection {...props} />
    </div>
  );
}
