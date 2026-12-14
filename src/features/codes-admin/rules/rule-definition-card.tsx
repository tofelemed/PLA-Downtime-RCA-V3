import type { ReactNode } from 'react';
import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { labelOf, RULE_KIND_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { usePlantDates } from '../hooks/use-plant-dates';
import { ruleDefinitionHelp } from '../model/rules-help';
import { definitionTitle } from '../model/rule-title';
import { RuleDefinitionText } from './rule-definition-text';

export interface RuleDefinitionCardProps {
  schema: RulesSchemaView;
  rule: RuleView;
  /** the signed-in user, to mark a waiting draft "(yours)" */
  currentUserId: string | null;
}

/** "Bahram, 12 Nov 09:40 (yours)": who drafted the waiting draft and when it last changed (Ask 50.2). */
function useDraftText(rule: RuleView, currentUserId: string | null): string | null {
  const users = useUserNames([rule.draft?.authorId]);
  const dates = usePlantDates();
  const draft = rule.draft;
  if (!draft || rule.state === 'retired') return null;
  const who = draft.authorId ? users.nameOf(draft.authorId) : null;
  const when = draft.updatedAt ? dates.shortDateTime(draft.updatedAt) : null;
  const yours = draft.authorId && draft.authorId === currentUserId ? ' (yours)' : '';
  return `${[who, when].filter(Boolean).join(', ') || 'Waiting'}${yours}`;
}

/** The rule's own facts as label and value rows: kind, priority, the version in force, a waiting draft, the description. */
function RuleFacts({ rule, currentUserId }: { rule: RuleView; currentUserId: string | null }) {
  const { number } = useNumberFormat();
  const draft = useDraftText(rule, currentUserId);
  const facts: Array<[string, ReactNode]> = [
    ['Kind', labelOf(RULE_KIND_LABELS, rule.kind)],
    ['Priority', <span key="priority" title="Lower runs first">{number(rule.priority)}</span>],
    ['In force', rule.activeVersion === null ? 'Not activated' : `Version ${number(rule.activeVersion)}`],
    ...(draft ? [['Draft waiting', <span key="draft" data-testid="draft-waiting">{draft}</span>] as [string, ReactNode]] : []),
    ['Description', rule.description || 'Not stated'],
  ];
  return (
    <Section framed title="Rule" headingLevel={3} attributes={{ 'data-testid': 'rule-facts' }}>
      <dl className="grid gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-[8rem_minmax(0,1fr)]">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

/**
 * The Builder view read first (owner 14 Dec 2026): the rule's facts beside its definition in words, the definition card
 * titled by what it shows (the waiting draft, the version in force, or a retired rule) with its "?" (how a rule takes
 * effect: a hard rule). "Edit" at the top right opens the draft as a step form.
 */
export function RuleDefinitionCard({ schema, rule, currentUserId }: RuleDefinitionCardProps) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <RuleFacts rule={rule} currentUserId={currentUserId} />
      <Section framed title={definitionTitle(rule)} headingLevel={3} help={ruleDefinitionHelp()} attributes={{ 'data-testid': 'rule-definition' }}>
        <RuleDefinitionText rule={rule} schema={schema} />
      </Section>
    </div>
  );
}
