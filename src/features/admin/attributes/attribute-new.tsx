import { Link, useNavigate } from 'react-router-dom';
import { ATTRIBUTE_ENTITY_TYPES, type AttributeEntityType } from '@/api/v2/types/administration';
import { RecordFacts } from '@/features/master-data/plant-equipment/record-facts';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { describeError } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { FieldFields, hasRules, RuleFields, ValueFields, type AttributeFieldsProps } from './attribute-fields';
import { fieldFacts, ruleFacts, valueFacts } from './attribute-facts';
import { attributesListOf, type AttributeFormErrors } from './attribute-form-model';
import { AttributeSubPage } from './attribute-layout';
import { READ_ONLY_NOTE } from './attributes-help';
import { useAttributeCreate, type AttributeCreate } from './use-attribute-create';

const STEP_CLASS = 'flex flex-col gap-4';

/** The fields each step holds: Next waits for their checks; a refusal returns to the first step with a marked field. */
const STEP_FIELDS: Readonly<Record<string, readonly string[]>> = {
  field: ['entityType', 'name', 'dataType', 'displayName', 'description'],
  value: ['defaultValue', 'displayOrder', 'isRequired', 'isActive'],
  rules: ['minLength', 'maxLength', 'pattern', 'minValue', 'maxValue', 'options'],
};

const blockedOf = (key: string, checks: AttributeFormErrors): string | null =>
  (STEP_FIELDS[key] ?? []).map((field) => checks[field as keyof AttributeFormErrors]).find(Boolean) ?? null;

/** The level of `?level=`, Units for anything else. */
function levelOf(raw: string | null): AttributeEntityType {
  return (ATTRIBUTE_ENTITY_TYPES as readonly string[]).includes(raw ?? '') ? (raw as AttributeEntityType) : 'Unit';
}

/** Field → Value → Rules (types with rules only) → Review (owner 14 Dec 2026: step forms for new records). */
function attributeSteps(form: AttributeCreate): FormStep[] {
  const props: AttributeFieldsProps = { values: form.values, errors: form.errors, mode: 'create', set: form.set };
  const anyCheck = Object.values(form.checks).find(Boolean) ?? null;
  const ruled = hasRules(form.values.dataType);
  const review = <RecordFacts testId="attribute-review" facts={[...fieldFacts(form.values), ...valueFacts(form.values), ...(ruled ? ruleFacts(form.values) : [])]} />;
  return [
    { key: 'field', label: 'Field', content: <div className={STEP_CLASS}><FieldFields {...props} /></div>, blockedReason: blockedOf('field', form.checks) },
    { key: 'value', label: 'Value', content: <div className={STEP_CLASS}><ValueFields {...props} /></div>, blockedReason: blockedOf('value', form.checks) },
    ...(ruled ? [{ key: 'rules', label: 'Rules', content: <div className={STEP_CLASS}><RuleFields {...props} /></div>, blockedReason: blockedOf('rules', form.checks) }] : []),
    { key: 'review', label: 'Review', content: review, blockedReason: anyCheck },
  ];
}

/** Saved: open the attribute (primary), add another, back to the list at the level. */
function createdOutcome(form: AttributeCreate, onAddAnother: () => void): StepOutcome | null {
  const created = form.created;
  if (!created) return null;
  return {
    kind: 'success',
    title: 'Attribute created',
    detail: created.displayName,
    actions: (
      <>
        <Button asChild><Link to={`/admin/attributes/${created.id}`}>View attribute</Link></Button>
        <Button type="button" variant="secondary" onClick={onAddAnother}>Add another</Button>
        <Button asChild variant="secondary"><Link to={attributesListOf(created.entityType)}>Back to Custom attributes</Link></Button>
      </>
    ),
  };
}

/** Refused: the server's reason in plain words and the way back to the step holding the refused field. */
function refusedOutcome(form: AttributeCreate, onBack: () => void): StepOutcome | null {
  if (!form.failure) return null;
  return {
    kind: 'error',
    title: 'The attribute was not created',
    detail: describeError(form.failure).message,
    actions: <Button type="button" onClick={onBack} data-testid="create-refused-back">Back to the form</Button>,
  };
}

function NewAttributeForm({ level }: { level: AttributeEntityType }) {
  const navigate = useNavigate();
  const form = useAttributeCreate(level);
  const steps = attributeSteps(form);
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.addAnother();
    state.goTo(0);
  };
  const backToForm = () => {
    form.clearFailure();
    const index = steps.findIndex((step) => (STEP_FIELDS[step.key] ?? []).some((field) => form.errors[field as keyof AttributeFormErrors]));
    state.goTo(Math.max(index, 0));
  };
  const leave = () => navigate(attributesListOf(level));
  const cancel = () => {
    if (!form.dirty) return leave();
    void form.confirmLeave().then((ok) => ok && leave());
  };
  return (
    <StepForm
      testId="attribute-form"
      steps={steps}
      state={state}
      submitLabel="Create attribute"
      onSubmit={() => void form.save()}
      submitting={form.saving}
      onCancel={cancel}
      outcome={createdOutcome(form, addAnother) ?? refusedOutcome(form, backToForm)}
    />
  );
}

/** `/admin/attributes/new?level=Unit`: "Admin panel › New attribute" as a step form (owner 14 Dec 2026). */
export function NewAttributePage() {
  const [params] = useLatestSearchParams();
  const { canManageMasterData } = useCapabilities();
  const level = levelOf(params.get('level'));
  return (
    <AttributeSubPage level={level} title="New attribute">
      {canManageMasterData ? <NewAttributeForm level={level} /> : <DataState state="no-permission" detail={READ_ONLY_NOTE} />}
    </AttributeSubPage>
  );
}
