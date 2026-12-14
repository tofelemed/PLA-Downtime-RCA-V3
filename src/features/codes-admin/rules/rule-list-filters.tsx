import type { RuleKind, RuleState } from '@/api/v2/types/rules';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { RULE_KIND_LABELS, RULE_STATE_LABELS } from '@/features/ux-kit/labels';
import { useUrlParam } from '../hooks/use-url-param';
import { RULE_FILTER_KINDS, RULE_FILTER_STATES } from '../model/rule-filters';

const stateLabel = (state: RuleState | '') => (state ? RULE_STATE_LABELS[state] : 'All states');
const kindLabel = (kind: RuleKind | '') => (kind ? RULE_KIND_LABELS[kind] : 'All kinds');

/** The rule list card's head (owner 14 Dec 2026): "All states" and "All kinds", named by their options; URL keys `state`, `kind`. */
export function RuleListFilters() {
  const [state, setState] = useUrlParam<RuleState | ''>('state', RULE_FILTER_STATES, '');
  const [kind, setKind] = useUrlParam<RuleKind | ''>('kind', RULE_FILTER_KINDS, '');
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="rule-filters">
      <BandSelect<RuleState | ''> id="rule-state-filter" label="State" value={state} options={RULE_FILTER_STATES} labelOf={stateLabel} onChange={setState} widthClass="w-auto" />
      <BandSelect<RuleKind | ''> id="rule-kind-filter" label="Kind" value={kind} options={RULE_FILTER_KINDS} labelOf={kindLabel} onChange={setKind} widthClass="w-auto" />
    </div>
  );
}
