import { useNavigate } from 'react-router-dom';
import { useRules } from '@/api/v2/queries/rules';
import type { RuleKind, RuleState, RuleView } from '@/api/v2/types/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { NewRuleButton } from '../codes-header-actions';
import { useUrlParam } from '../hooks/use-url-param';
import { RULE_FILTER_KINDS, RULE_FILTER_STATES, ruleListEmpty } from '../model/rule-filters';
import { RuleKindText, RuleStateBadges } from './rule-kind-badges';
import { RuleListFilters } from './rule-list-filters';

type Column = DataTableColumn<RuleView>;

const inForceText = (rule: RuleView) => (rule.activeVersion === null ? 'Not activated' : `Version ${rule.activeVersion}`);
const nameCell = (rule: RuleView) => <span data-testid="rule-item" data-name={rule.name} data-state={rule.state}>{rule.name}</span>;

/** Name · Kind · State · In force · Priority (ruling 11): "Draft waiting" is a badge in the State cell, not a column. */
const WIDE: Column[] = [
  { id: 'name', header: 'Name', cell: nameCell },
  { id: 'kind', header: 'Kind', cell: (rule) => <RuleKindText kind={rule.kind} /> },
  { id: 'state', header: 'State', cell: (rule) => <RuleStateBadges rule={rule} /> },
  { id: 'version', header: 'In force', nowrap: true, cell: inForceText },
  { id: 'priority', header: 'Priority', align: 'right', cell: (rule) => rule.priority },
];

/** Below 640 px one stacked column (ruling 33): name with its state, kind, version and priority. */
const STACKED: Column[] = [
  {
    id: 'name',
    header: 'Rule',
    cell: (rule) => (
      <StackedCell
        lines={[
          { parts: [nameCell(rule)], tone: 'strong', badge: <RuleStateBadges rule={rule} /> },
          { parts: [<RuleKindText key="kind" kind={rule.kind} />] },
          { parts: [inForceText(rule), `Priority ${rule.priority}`], tone: 'muted', keepWhole: true },
        ]}
      />
    ),
  },
];

/**
 * Declarative admin rules (plan 3.8, NFR02), 20 per page with state and kind filters in the URL; a row opens the rule's
 * page. Owner 14 Dec 2026: one framed card, the filters on the left of its head and "New rule" (rule authors) at its right end.
 */
export function RulesPanel() {
  const navigate = useNavigate();
  const { canAuthorRules } = useCapabilities();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [state] = useUrlParam<RuleState | ''>('state', RULE_FILTER_STATES, '');
  const [kind] = useUrlParam<RuleKind | ''>('kind', RULE_FILTER_KINDS, '');
  const rules = useRules({ state: state || undefined, kind: kind || undefined });
  return (
    <div data-testid="rules-panel">
      <Section framed titleHidden title="Rules" titleAside={<RuleListFilters />} actions={canAuthorRules ? <NewRuleButton /> : undefined} attributes={{ 'data-testid': 'rules-card' }}>
        <DataTable
          caption="Rules"
          columns={wide ? WIDE : STACKED}
          rows={rules.rows}
          getRowKey={(rule) => rule.id}
          pager={rules.pager}
          status={rules.status}
          empty={ruleListEmpty({ filtered: Boolean(state || kind), author: canAuthorRules })}
          onRowClick={(rule) => navigate(`/master-data/codes-rules/rules/${rule.id}`)}
          rowLabel={(rule) => `Rule ${rule.name}`}
        />
      </Section>
    </div>
  );
}
