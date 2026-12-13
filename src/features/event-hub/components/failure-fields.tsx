import { useId, useMemo, type ReactNode } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { DataState } from '@/features/ux-kit/data-state';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { useAssetDirectory } from '@/api/v2/queries/assets';
import { useFailureDictionary } from '@/api/v2/queries/failure-dictionary';
import type { FailureDictionaryEntryView } from '@/api/v2/types/failure-dictionary';
import type { EventFormField, EventFormValues, FieldErrors } from '../model/event-form';
import { dictionaryOptions, equipmentClassOf } from '../model/failure-dictionary-options';
import type { FailureField } from '../model/failure-form';
import { FIELD_WIDTH } from './field-width';
import { StepSection } from './step-section';

const SEVERITIES: ReadonlyArray<[string, string]> = [
  ['', 'Pending investigation'],
  ['critical', 'Critical — function lost (counts in MTBF)'],
  ['degraded', 'Degraded — function partly lost (counts in MTBF)'],
  ['incipient', 'Incipient — no loss of function yet (not a failure)'],
];

const CODED_FIELDS: ReadonlyArray<[FailureField & EventFormField, string, string]> = [
  ['maintainableItem', 'Maintainable item', 'e.g. mechanical seal'],
  ['failureMode', 'Failure mode', 'e.g. external leakage'],
  ['failureMechanism', 'Mechanism', 'e.g. wear'],
  ['failureCause', 'Cause', 'e.g. inadequate flush'],
  ['detectionMethod', 'Detection method', 'e.g. inspection'],
];

interface FailureForm {
  values: EventFormValues;
  errors: FieldErrors;
  setField: (field: EventFormField, value: string) => void;
}

export interface FailureDictionaryContext {
  entries: readonly FailureDictionaryEntryView[];
  /** equipment class of the event's asset; null = unknown (every class's codes are offered) */
  assetClass: string | null;
  /** the dictionary is still loading (fix round 31.6): the coded fields wait as disabled selects */
  loading?: boolean;
  /** the dictionary request failed: the error line with Retry, the coded fields disabled */
  error?: unknown;
  onRetry?: () => void;
}

const DICTIONARY_LOADING = 'Loading the failure dictionary…';

/** A coded field while the dictionary loads or failed: a disabled select keeping the stored value, never free text. */
function WaitingSelect({ field, value, describedBy }: { field: string; value: string; describedBy?: string }) {
  return (
    <select id={field} className={FORM_SELECT_CLASS} value={value} disabled aria-describedby={describedBy} onChange={() => undefined}>
      <option value="">— not known yet —</option>
      {value && <option value={value}>{value}</option>}
    </select>
  );
}

interface CodedFieldProps {
  field: FailureField & EventFormField;
  label: string;
  placeholder: string;
  form: FailureForm;
  dictionary: FailureDictionaryContext;
  /** set while the dictionary is not usable: the id of the line that says why */
  waitingFor?: string;
}

function CodedField({ field, label, placeholder, form, dictionary, waitingFor }: CodedFieldProps) {
  const { values, errors, setField } = form;
  if (dictionary.loading || dictionary.error) {
    return (
      <FormField id={field} label={label} error={errors[field]} className={FIELD_WIDTH.select}>
        <WaitingSelect field={field} value={values[field]} describedBy={waitingFor} />
      </FormField>
    );
  }
  const options = dictionaryOptions(dictionary.entries, field, { assetClass: dictionary.assetClass, current: values[field] });
  return (
    <FormField id={field} label={label} error={errors[field]} className={FIELD_WIDTH.select}>
      {options ? (
        <select id={field} className={FORM_SELECT_CLASS} value={values[field]} onChange={(e) => setField(field, e.target.value)}>
          <option value="">— not known yet —</option>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <Input id={field} value={values[field]} placeholder={placeholder} maxLength={field === 'failureMode' ? 255 : 100} onChange={(e) => setField(field, e.target.value)} />
      )}
    </FormField>
  );
}

/** Why the coded fields wait: one loading line, or the failed request with Retry (an error never reads as empty). */
function DictionaryState({ dictionary, lineId }: { dictionary: FailureDictionaryContext; lineId: string }) {
  if (dictionary.error) {
    return (
      <div className="basis-full" id={lineId}>
        <DataState state="error" error={dictionary.error} onRetry={dictionary.onRetry} />
      </div>
    );
  }
  if (!dictionary.loading) return null;
  return (
    <p id={lineId} role="status" className="basis-full text-sm text-muted-foreground">
      {DICTIONARY_LOADING}
    </p>
  );
}

/**
 * SME D8 / D11: the technical failure description of a stop (ISO 14224-aligned). Severity decides whether
 * it is a functional failure for MTBF. With a plant dictionary each field picks a code of its list (items
 * and modes of the asset's equipment class); free text only when the dictionary answered without entries of
 * that list (fix round 31.6: while it loads or after it failed, the fields wait). Every field may stay empty
 * until the investigation knows it. Downtime only; operations reasons stay in the reason code.
 */
export interface FailureFieldsViewProps {
  form: FailureForm;
  dictionary: FailureDictionaryContext;
  /** opt-in: wraps the fields (the lock of a source-owned failure mode) */
  wrap?: (children: ReactNode) => ReactNode;
  /** opt-in: the glyph after the label (page 31 Ask 3: who validated the failure detail) */
  glyph?: ReactNode;
  /** opt-in: the section's action at the right end of its label (the source's Override) */
  action?: ReactNode;
}

export function FailureFieldsView({ form, dictionary, wrap = (children) => children, glyph, action }: FailureFieldsViewProps) {
  const { values, setField } = form;
  const lineId = useId();
  if (values.physicalType !== 'downtime') return null;
  const waitingFor = dictionary.loading || dictionary.error ? lineId : undefined;
  const fields = (
    <>
      <FormField id="failureSeverity" label="Severity" className={FIELD_WIDTH.wide}>
        <select id="failureSeverity" className={FORM_SELECT_CLASS} value={values.failureSeverity} onChange={(e) => setField('failureSeverity', e.target.value)}>
          {SEVERITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </FormField>
      {CODED_FIELDS.map(([field, label, placeholder]) => (
        <CodedField key={field} field={field} label={label} placeholder={placeholder} form={form} dictionary={dictionary} waitingFor={waitingFor} />
      ))}
    </>
  );
  return (
    <StepSection title="Failure detail" aside={dictionary.assetClass ? `Equipment class ${dictionary.assetClass}` : undefined} glyph={glyph} action={action} testId="failure-fields">
      {wrap(fields)}
      <DictionaryState dictionary={dictionary} lineId={lineId} />
    </StepSection>
  );
}

/** The failure fields with the plant's dictionary and the event asset's equipment class (page 31 ruling 5: a titled section). */
export function FailureFields({ form, assetId, wrap, glyph, action }: { form: FailureForm; assetId: string | null } & Pick<FailureFieldsViewProps, 'wrap' | 'glyph' | 'action'>) {
  const isDowntime = form.values.physicalType === 'downtime';
  const { entries, isLoading, error, refetch } = useFailureDictionary(isDowntime);
  const { assets } = useAssetDirectory();
  const assetType = assets.find((a) => a.id === assetId)?.assetType ?? null;
  const dictionary = useMemo<FailureDictionaryContext>(
    () => ({ entries, assetClass: equipmentClassOf(entries, assetType), loading: isLoading === true, error: error ?? null, onRetry: refetch ? () => void refetch() : undefined }),
    [entries, assetType, isLoading, error, refetch],
  );
  return <FailureFieldsView form={form} dictionary={dictionary} wrap={wrap} glyph={glyph} action={action} />;
}
