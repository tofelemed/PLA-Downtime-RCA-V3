import type { ReactNode } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Textarea } from '@/components/ui/textarea';
import { FormField, type FormFieldProps } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { PHYSICAL_TYPES } from '../model/event-filters';
import type { EventFormState } from '../hooks/use-event-form';
import { useSourceOverrides, type SourceOverrides } from '../hooks/use-source-overrides';
import { useEventHubEnv } from '../use-event-hub-env';
import { AssetField } from './asset-field';
import { ClassificationPart } from './classification-part';
import { DeclaredFields } from './declared-fields';
import { FailureFields } from './failure-fields';
import { IntervalFields } from './interval-fields';
import { OriginFields } from './origin-fields';
import { QualityFields } from './quality-fields';
import { ReasonFields } from './reason-fields';
import { SourceOwnedField } from './source-owned-field';
import { CodingVerifiedLine, FailureValidatedLine } from './verification-line';

/** Kit field with the event form's historical error test id (`error-<id>`). */
function Field(props: FormFieldProps) {
  return <FormField errorTestId={`error-${props.id}`} {...props} />;
}

export interface EventFormFieldsProps {
  form: EventFormState;
  mode: 'create' | 'edit';
  /** edit: the stored event (its stored duration is shown read-only) */
  event?: ProductionEventView | null;
}

type PartProps = Required<Pick<EventFormFieldsProps, 'form' | 'mode'>> & { event: ProductionEventView | null; overrides: SourceOverrides };

/** Wraps a field (or a group, keeping the owned field's name) in "From <source> · Override…" when the source owns it. */
const LAYOUT: Readonly<Record<'field' | 'wide' | 'group', string | undefined>> = { field: undefined, wide: 'sm:col-span-2', group: 'grid gap-3 sm:col-span-2 sm:grid-cols-2' };

const ownedBy = (overrides: SourceOverrides, fields: readonly string[], layout: keyof typeof LAYOUT = 'field') => (children: ReactNode) => (
  <SourceOwnedField fields={fields} overrides={overrides} group={layout === 'group'} className={LAYOUT[layout]}>
    {children}
  </SourceOwnedField>
);

/** "Event": the unit (new events only), the type and, moved up beside them, the asset (ruling 5). */
function EventPart({ form, mode, overrides }: PartProps) {
  const env = useEventHubEnv();
  const { values, errors, setField } = form;
  const chooseUnit = (unitId: string) => {
    setField('unitId', unitId);
    setField('assetId', '');
  };
  return (
    <FormPart title="Event" testId="part-event">
      {mode === 'create' && (
        <Field id="unitId" label="Unit" error={errors.unitId} required>
          <select id="unitId" className={FORM_SELECT_CLASS} value={values.unitId} onChange={(e) => chooseUnit(e.target.value)}>
            <option value="">— choose —</option>
            {env.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </select>
        </Field>
      )}
      {ownedBy(overrides, ['physicalType'])(
        <Field id="physicalType" label="Type" error={errors.physicalType}>
          <select id="physicalType" className={FORM_SELECT_CLASS} value={values.physicalType} onChange={(e) => setField('physicalType', e.target.value)}>
            {PHYSICAL_TYPES.map((type) => <option key={type} value={type}>{labelOf(PHYSICAL_TYPE_LABELS, type)}</option>)}
          </select>
        </Field>,
      )}
      {ownedBy(overrides, ['assetId'])(<AssetField form={form} />)}
    </FormPart>
  );
}

/** "Time": the plant clock named once (ruling 8); a source-owned interval as read-only rows. */
function TimePart({ form, mode, event, overrides }: PartProps) {
  const env = useEventHubEnv();
  return (
    <FormPart title="Time" hint={`Plant clock (${env.timezone})`} testId="part-time">
      <IntervalFields form={form} mode={mode} event={event} sourceName={overrides.intervalOwned ? overrides.source : null} />
    </FormPart>
  );
}

/** "Coding": the reason (or the split), the coding note, investigation pending, and who verified it (Ask 3). */
function CodingPart({ form, mode, event }: PartProps) {
  return (
    <FormPart title="Coding" testId="part-coding">
      <ReasonFields form={form} event={event} />
      {mode === 'edit' && <CodingVerifiedLine event={event} />}
    </FormPart>
  );
}

/** "Description" and, on edit, the reason for the change. */
function DescriptionPart({ form, mode, overrides }: PartProps) {
  const { values, errors, setField } = form;
  return (
    <FormPart title="Description" testId="part-description">
      {ownedBy(overrides, ['description'], 'wide')(
        <div className="sm:col-span-2">
          <Field id="description" label="Description" error={errors.description}>
            <Textarea id="description" value={values.description} maxLength={4000} onChange={(e) => setField('description', e.target.value)} />
          </Field>
        </div>,
      )}
      {mode === 'edit' && (
        <div className="sm:col-span-2">
          <Field id="changeReason" label="Reason for the change (optional)" error={errors.changeReason} hint="Kept in the event history with this revision">
            <Textarea id="changeReason" value={values.changeReason} maxLength={1000} rows={2} onChange={(e) => setField('changeReason', e.target.value)} />
          </Field>
        </div>
      )}
    </FormPart>
  );
}

/**
 * The event form's titled parts (page 31 ruling 5): for a stop Coding first (E-3: coding is the main task), then Event,
 * Time, Classification and impact, Origin, Failure detail and Description; other kinds put Coding after their quantity
 * part. E-5: fields the source owns say so and unlock with "Override…"; a source-owned interval is read only.
 */
export function EventFormFields({ form, mode, event = null }: EventFormFieldsProps) {
  const { values } = form;
  const overrides = useSourceOverrides(event, form);
  const part: PartProps = { form, mode, event, overrides };
  const stop = values.physicalType === 'downtime';
  return (
    <div className="space-y-4">
      {stop && <CodingPart {...part} />}
      <EventPart {...part} />
      <TimePart {...part} />
      <ClassificationPart form={form} mode={mode} event={event} overrides={overrides} />
      {stop && (
        <FormPart title="Origin" testId="part-origin">
          <OriginFields form={form} />
        </FormPart>
      )}
      {stop && <FailureFields form={form} assetId={values.assetId || null} wrap={ownedBy(overrides, ['failureMode'], 'group')} footer={mode === 'edit' ? <FailureValidatedLine event={event} /> : null} />}
      <QualityFields form={form} wrap={ownedBy(overrides, ['quantity', 'quantityUom'], 'group')} />
      {values.physicalType === 'production_loss' && <DeclaredFields form={form} />}
      {!stop && <CodingPart {...part} />}
      <DescriptionPart {...part} />
    </div>
  );
}
