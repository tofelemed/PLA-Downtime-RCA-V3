import type { RuleKind, RuleState } from '@/api/v2/types/rules';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { RULE_KIND_LABELS, RULE_STATE_LABELS } from '@/features/ux-kit/labels';
import { useUrlParam } from '../hooks/use-url-param';
import { RULE_FILTER_KINDS, RULE_FILTER_STATES } from '../model/rule-filters';

const stateLabel = (state: RuleState | '') => (state ? RULE_STATE_LABELS[state] : 'All states');
const kindLabel = (kind: RuleKind | '') => (kind ? RULE_KIND_LABELS[kind] : 'All kinds');

/**
 * The Rules band (page 50 ruling 5): "All states" and "All kinds", unlabelled and named by their options; the URL keys
 * (`state`, `kind`) are unchanged. Below 640 px one summary button ("All states · All kinds").
 */
export function RulesBand() {
  const [state, setState] = useUrlParam<RuleState | ''>('state', RULE_FILTER_STATES, '');
  const [kind, setKind] = useUrlParam<RuleKind | ''>('kind', RULE_FILTER_KINDS, '');
  return (
    <PageBand label="Rules" summary={`${stateLabel(state)} · ${kindLabel(kind)}`} testId="rule-filters">
      <BandSelect<RuleState | ''> id="rule-state-filter" label="State" value={state} options={RULE_FILTER_STATES} labelOf={stateLabel} onChange={setState} widthClass="sm:w-44" />
      <BandSelect<RuleKind | ''> id="rule-kind-filter" label="Kind" value={kind} options={RULE_FILTER_KINDS} labelOf={kindLabel} onChange={setKind} widthClass="sm:w-52" />
    </PageBand>
  );
}
