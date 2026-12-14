import type { RuleKind, RulesSchemaView } from '@/api/v2/types/rules';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '@/features/ux-kit/form-field';
import type { FormStep } from '@/features/ux-kit/step-form';
import { labelOf, RULE_KIND_LABELS } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { RuleFormState } from '../hooks/use-rule-form';
import { ActionsSection, ConditionsSection } from './conditions-section';
import { ValidationSummary } from './validation-summary';

interface StepProps {
  form: RuleFormState;
  schema: RulesSchemaView;
  /** an existing rule keeps its kind */
  kindLocked: boolean;
}

/** Step 1: name, kind, priority and description, each sized to its content. */
function RuleStep({ form, schema, kindLocked }: StepProps) {
  const { draft, patch, setKind } = form.state;
  return (
    <div className="flex flex-wrap items-start gap-3">
      <FormField id="rule-name" label="Name" required>
        <Input id="rule-name" className="w-72" value={draft.name} onChange={(event) => patch({ name: event.target.value })} />
      </FormField>
      <FormField id="rule-kind" label="Kind">
        <NativeSelect size="form" id="rule-kind" testId="rule-kind" value={draft.kind} onChange={(value) => setKind(value as RuleKind)} options={schema.kinds.map((entry) => ({ value: entry.kind, label: entry.label }))} disabled={kindLocked} />
      </FormField>
      <FormField id="rule-priority" label="Priority">
        <Input id="rule-priority" type="number" min={0} className="w-24" title="Lower runs first" value={draft.priority} onChange={(event) => patch({ priority: event.target.value })} />
      </FormField>
      <FormField id="rule-description" label="Description" className="w-full max-w-xl">
        <Input id="rule-description" value={draft.description} onChange={(event) => patch({ description: event.target.value })} />
      </FormField>
    </div>
  );
}

/** Step 4: what is about to be saved as label and value rows, and the server's live check of the definition. */
function ReviewStep({ form, schema }: StepProps) {
  const { number } = useNumberFormat();
  const { draft } = form.state;
  const facts: Array<[string, string]> = [
    ['Name', draft.name.trim() || 'Not set'],
    ['Kind', labelOf(RULE_KIND_LABELS, draft.kind)],
    ['Priority', number(Number(draft.priority) || 0)],
    ['Description', draft.description.trim() || 'Not stated'],
    ['Conditions', number(draft.all.length + draft.any.length)],
    ['Actions', number(draft.actions.length)],
  ];
  return (
    <div className="space-y-3 text-[13px]">
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[8rem_minmax(0,1fr)]" data-testid="rule-review">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <ValidationSummary check={form.checked.data} checking={form.checked.isFetching} general={form.errors.general} limits={schema.limits} />
    </div>
  );
}

/** The first step with a marked field after a refused save (conditions, else actions, else the rule's own fields). */
export function stepOfRuleErrors(form: RuleFormState): number {
  const { draft } = form.state;
  const marked = (keys: readonly string[]) => keys.some((key) => (form.errors.rows[key] ?? []).length > 0);
  if (marked([...draft.all, ...draft.any].map((row) => row.key))) return 1;
  if (marked(draft.actions.map((row) => row.key))) return 2;
  return 0;
}

/** The four steps of a rule (owner 14 Dec 2026): Rule → Conditions → Actions → Review; the name is the one required field. */
export function ruleFormSteps(props: StepProps): FormStep[] {
  const { form, schema } = props;
  const lists = { state: form.state, schema, references: form.references, errors: form.errors, disabled: false };
  return [
    { key: 'rule', label: 'Rule', content: <RuleStep {...props} />, blockedReason: form.state.draft.name.trim() ? null : 'Enter a name.' },
    {
      key: 'conditions',
      label: 'Conditions',
      content: (
        <div className="space-y-4">
          <ConditionsSection list="all" {...lists} />
          <ConditionsSection list="any" {...lists} />
        </div>
      ),
    },
    { key: 'actions', label: 'Actions', content: <ActionsSection {...lists} /> },
    { key: 'review', label: 'Review', content: <ReviewStep {...props} />, blockedReason: form.state.draft.name.trim() ? null : 'Enter a name.' },
  ];
}
