import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useRuleValueText } from '../hooks/use-rule-value-text';
import { definitionSentences } from '../model/rule-describe';

/**
 * The rule in words for readers and retired rules (page 50 ruling 27): what the card shows (the waiting draft, else the
 * version in force) as sentences, with its priority and description; never disabled pickers.
 */
export function RuleDefinitionText({ rule, schema }: { rule: RuleView; schema: RulesSchemaView }) {
  const valueText = useRuleValueText(schema);
  const { number } = useNumberFormat();
  const definition = rule.draft?.definition ?? rule.activeDefinition;
  return (
    <div className="space-y-3 text-sm" data-testid="rule-definition-text">
      {definition ? (
        <ul className="space-y-1">
          {definitionSentences(definition, schema, valueText).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">No definition recorded.</p>
      )}
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_1fr]">
        <dt className="text-muted-foreground">Priority</dt>
        <dd>{number(rule.priority)} (lower runs first)</dd>
        <dt className="text-muted-foreground">Description</dt>
        <dd>{rule.description || 'Not stated'}</dd>
      </dl>
    </div>
  );
}
