import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEditMode } from '../hooks/use-edit-mode';
import { RuleDefinitionCard } from './rule-definition-card';
import { RuleStepForm } from './rule-step-form';
import { RuleVersions } from './rule-versions';
import { SimulationPanel } from './simulation-panel';

export type RuleViewKey = 'builder' | 'simulation' | 'versions';

export interface RuleDetailProps {
  rule: RuleView;
  schema: RulesSchemaView;
  view: RuleViewKey;
  currentUserId: string | null;
}

/**
 * One rule's chosen view (owner 14 Dec 2026): the Builder reads the rule and its definition until "Edit", which opens the
 * draft as a step form; Simulation; Versions.
 */
export function RuleDetail({ rule, schema, view, currentUserId }: RuleDetailProps) {
  const { canAuthorRules } = useCapabilities();
  const edit = useEditMode();
  const editing = edit.editing && canAuthorRules && rule.state !== 'retired';
  return (
    <div className="space-y-4" data-testid="rule-detail" data-state={rule.state} data-active-version={rule.activeVersion ?? ''} data-has-draft={Boolean(rule.draft)}>
      {view === 'builder' && (editing ? <RuleStepForm key={rule.id} schema={schema} rule={rule} onClose={edit.stop} /> : <RuleDefinitionCard schema={schema} rule={rule} currentUserId={currentUserId} />)}
      {view === 'simulation' && <SimulationPanel key={`${rule.id}:${rule.rowVersion}`} rule={rule} schema={schema} />}
      {view === 'versions' && <RuleVersions rule={rule} schema={schema} />}
    </div>
  );
}
