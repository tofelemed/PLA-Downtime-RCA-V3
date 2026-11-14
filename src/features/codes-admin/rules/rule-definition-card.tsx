import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { ruleDefinitionHelp } from '../model/rules-help';
import { definitionTitle } from '../model/rule-title';
import { RuleActivateAction } from './rule-actions';
import { RuleDefinitionText } from './rule-definition-text';
import { RuleEditor } from './rule-editor';

export interface RuleDefinitionCardProps {
  schema: RulesSchemaView;
  /** null = a new rule */
  rule: RuleView | null;
  currentUserId: string | null;
}

/**
 * The Builder view (page 50 ruling 27): one framed card titled by what it shows, "Activate draft…" in its head for rule
 * approvers and its one help. Rule authors keep the builder; readers and retired rules read the definition as lines.
 */
export function RuleDefinitionCard({ schema, rule, currentUserId }: RuleDefinitionCardProps) {
  const { canAuthorRules } = useCapabilities();
  const asText = rule !== null && (rule.state === 'retired' || !canAuthorRules);
  return (
    <Section
      framed
      title={definitionTitle(rule)}
      help={ruleDefinitionHelp()}
      actions={rule ? <RuleActivateAction rule={rule} currentUserId={currentUserId} /> : undefined}
      attributes={{ 'data-testid': 'rule-definition' }}
    >
      {asText && rule ? <RuleDefinitionText rule={rule} schema={schema} /> : <RuleEditor key={rule ? `${rule.id}:${rule.rowVersion}` : 'new'} schema={schema} rule={rule} />}
    </Section>
  );
}
