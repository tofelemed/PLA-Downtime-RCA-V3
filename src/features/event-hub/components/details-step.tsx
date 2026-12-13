import type { ReactNode } from 'react';
import { ClassificationPart } from './classification-part';
import { DeclaredFields } from './declared-fields';
import { FailureFields } from './failure-fields';
import { OriginFields } from './origin-fields';
import { QualityFields } from './quality-fields';
import { SectionOverride } from './section-override';
import { SourceOwnedField } from './source-owned-field';
import { StepSection } from './step-section';
import type { StepPartProps } from './step-part';
import { FailureValidatedLine } from './verification-line';

const FAILURE_OWNED = ['failureMode'] as const;
const QUANTITY_OWNED = ['quantity', 'quantityUom'] as const;

/**
 * Step 3 "Details", the type's own fields: the classification and impact; for a stop its origin and failure detail; the
 * quantity of off-spec product, output or a slowdown; a production loss's tonnes. Each section has its one Override.
 */
export function DetailsStep(props: StepPartProps) {
  const { form, mode, event, overrides } = props;
  const { values } = form;
  const stop = values.physicalType === 'downtime';
  const lock = (fields: readonly string[]) => (children: ReactNode) => (
    <SourceOwnedField fields={fields} overrides={overrides}>
      {children}
    </SourceOwnedField>
  );
  return (
    <div className="space-y-4">
      <ClassificationPart {...props} />
      {stop && (
        <StepSection title="Origin" testId="part-origin">
          <OriginFields form={form} />
        </StepSection>
      )}
      {stop && (
        <FailureFields
          form={form}
          assetId={values.assetId || null}
          wrap={lock(FAILURE_OWNED)}
          glyph={mode === 'edit' ? <FailureValidatedLine event={event} /> : null}
          action={<SectionOverride fields={FAILURE_OWNED} overrides={overrides} />}
        />
      )}
      <QualityFields form={form} wrap={lock(QUANTITY_OWNED)} action={<SectionOverride fields={QUANTITY_OWNED} overrides={overrides} />} />
      {values.physicalType === 'production_loss' && <DeclaredFields form={form} />}
    </div>
  );
}
