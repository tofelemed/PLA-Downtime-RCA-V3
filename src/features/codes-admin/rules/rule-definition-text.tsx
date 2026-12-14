import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { useRuleValueText } from '../hooks/use-rule-value-text';
import { definitionSentences } from '../model/rule-describe';

/**
 * The rule in words (page 50 ruling 27; owner 14 Dec 2026 read first): what the card shows (the waiting draft, else
 * the version in force) as sentences; never disabled pickers.
 */
export function RuleDefinitionText({ rule, schema }: { rule: RuleView; schema: RulesSchemaView }) {
  const valueText = useRuleValueText(schema);
  const definition = rule.draft?.definition ?? rule.activeDefinition;
  return (
    <div className="text-[13px]" data-testid="rule-definition-text">
      {definition ? (
        <ul className="space-y-1">
          {definitionSentences(definition, schema, valueText).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">No definition recorded.</p>
      )}
    </div>
  );
}
