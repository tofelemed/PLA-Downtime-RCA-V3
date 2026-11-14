import type { RuleKind, RuleState } from '@/api/v2/types/rules';

/** `?state=` of the rule list ('' = all states). */
export const RULE_FILTER_STATES: readonly (RuleState | '')[] = ['', 'draft', 'active', 'retired'];
/** `?kind=` of the rule list ('' = all kinds), in the catalog's order. */
export const RULE_FILTER_KINDS: readonly (RuleKind | '')[] = ['', 'coding_default', 'status_derivation', 'rca_trigger_hint', 'validation'];

export interface RuleListEmptyInput {
  filtered: boolean;
  author: boolean;
}

/** The rule list's empty words follow the reader and the filter (page 50 ruling 14); never the same title and text. */
export function ruleListEmpty({ filtered, author }: RuleListEmptyInput): { title: string; text: string } {
  if (filtered) return { title: 'No matching rules', text: 'No rule matches these filters.' };
  if (author) return { title: 'No rules yet', text: 'Draft a rule with New rule; it applies after a second person activates it.' };
  return { title: 'No rules yet', text: 'No rules in this plant yet.' };
}
