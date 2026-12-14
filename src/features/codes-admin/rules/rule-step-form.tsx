import { Link } from 'react-router-dom';
import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { Button } from '@/features/ux-kit/controls/button';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import { AdminRefusalAlert } from '../components/admin-refusal-alert';
import { useRuleForm, type RuleFormState } from '../hooks/use-rule-form';
import { RULES_LIST_PATH, rulePagePath } from '../model/codes-save-result';
import { ruleFormSteps, stepOfRuleErrors } from './rule-form-steps';

export interface RuleStepFormProps {
  schema: RulesSchemaView;
  /** null = a new rule */
  rule: RuleView | null;
  /** Cancel (after the leave question when something changed), and "Back to the rule" after a saved draft */
  onClose: () => void;
}

interface OutcomeInput {
  form: RuleFormState;
  rule: RuleView | null;
  onClose: () => void;
  addAnother: () => void;
  backToForm: () => void;
}

/** A new rule's draft: its page, another rule, the list. An existing rule's draft: back to the rule. */
function savedOutcome(saved: RuleView, { rule, onClose, addAnother }: OutcomeInput): StepOutcome {
  if (rule) {
    return { kind: 'success', title: 'Draft saved', detail: saved.name, actions: <Button type="button" onClick={onClose} data-testid="rule-saved-back">Back to the rule</Button> };
  }
  return {
    kind: 'success',
    title: 'Rule draft created',
    detail: saved.name,
    actions: (
      <>
        <Button asChild><Link to={rulePagePath(saved.id)} data-testid="rule-created-view">View rule</Link></Button>
        <Button type="button" variant="secondary" onClick={addAnother}>Add another</Button>
        <Button asChild variant="secondary"><Link to={RULES_LIST_PATH}>Rules</Link></Button>
      </>
    ),
  };
}

function outcomeOf(input: OutcomeInput): StepOutcome | null {
  const { saved, failure } = input.form.write;
  if (saved) return savedOutcome(saved, input);
  if (failure === null) return null;
  return {
    kind: 'error',
    title: 'The draft was not saved',
    detail: <AdminRefusalAlert error={failure} withFields={false} />,
    actions: <Button type="button" onClick={input.backToForm} data-testid="rule-refused-back">Back to the form</Button>,
  };
}

/**
 * A rule's draft as a step form (owner 14 Dec 2026): Rule → Conditions → Actions → Review, the server's live check on
 * the way, then the success screen (it applies only after a second person activates it) or the failure screen with the
 * way back to the step of the marked row. The same create and change calls as the one-page builder.
 */
export function RuleStepForm({ schema, rule, onClose }: RuleStepFormProps) {
  const form = useRuleForm(rule, schema);
  const steps = ruleFormSteps({ form, schema, kindLocked: rule !== null });
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.startOver();
    state.goTo(0);
  };
  const backToForm = () => {
    form.write.clearFailure();
    state.goTo(stepOfRuleErrors(form));
  };
  const cancel = async () => {
    if (await form.confirmLeave()) onClose();
  };
  return (
    <div data-testid="rule-editor" data-valid={form.checked.data?.valid ?? ''}>
      <StepForm
        testId="rule-form"
        steps={steps}
        state={state}
        submitLabel={rule ? 'Save draft' : 'Create draft'}
        onSubmit={() => void form.save()}
        submitting={form.write.pending}
        onCancel={() => void cancel()}
        outcome={outcomeOf({ form, rule, onClose, addAnother, backToForm })}
      />
    </div>
  );
}
