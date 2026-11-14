import { useLocation } from 'react-router-dom';
import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';
import { PageFootStrip } from '@/features/ux-kit/band';
import { RuleBand } from './rule-band';
import { RuleDefinitionCard } from './rule-definition-card';
import { RuleVersions } from './rule-versions';
import { SimulationPanel } from './simulation-panel';

export interface RuleDetailProps {
  rule: RuleView;
  schema: RulesSchemaView;
  currentUserId: string | null;
}

/** Builder · Simulation · Versions (`?tab=`), in work order: define → try → history (page 50 ruling 26). */
const VIEWS: readonly ViewMode[] = [
  { value: 'builder', label: 'Builder' },
  { value: 'simulation', label: 'Simulation' },
  { value: 'versions', label: 'Versions' },
];

/**
 * One rule (page 50 rulings 25–29): the read-only rule band, the view row, the chosen view's cards and a foot strip to
 * the next view. Activation sits in the Builder card's head, retirement at its foot.
 */
export function RuleDetail({ rule, schema, currentUserId }: RuleDetailProps) {
  const { pathname, search } = useLocation();
  const asked = new URLSearchParams(search).get('tab');
  const index = Math.max(0, VIEWS.findIndex((mode) => mode.value === asked));
  const view = VIEWS[index].value;
  const next = VIEWS[index + 1];
  return (
    <div className="space-y-6" data-testid="rule-detail" data-state={rule.state} data-active-version={rule.activeVersion ?? ''} data-has-draft={Boolean(rule.draft)}>
      <RuleBand rule={rule} currentUserId={currentUserId} />
      <ViewRow param="tab" options={VIEWS} label="Views of this rule" />
      {view === 'builder' && <RuleDefinitionCard schema={schema} rule={rule} currentUserId={currentUserId} />}
      {view === 'simulation' && <SimulationPanel key={`${rule.id}:${rule.rowVersion}`} rule={rule} schema={schema} />}
      {view === 'versions' && <RuleVersions rule={rule} schema={schema} />}
      {next && <PageFootStrip next={{ to: `${pathname}?tab=${next.value}`, label: next.label }} testId="rule-foot" />}
    </div>
  );
}
