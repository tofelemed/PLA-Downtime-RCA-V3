import { Link } from 'react-router-dom';
import type { RuleView } from '@/api/v2/types/rules';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { labelOf, RULE_STATE_LABELS } from '@/features/ux-kit/labels';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { usePlantDates } from '../hooks/use-plant-dates';
import { RULES_LIST_PATH } from '../model/codes-save-result';
import { DraftWaitingBadge, RuleKindText, RuleStateBadge } from './rule-kind-badges';

export interface RuleBandProps {
  rule: RuleView;
  /** the signed-in user, to mark a waiting draft "(yours)" */
  currentUserId: string | null;
}

/** "· Bahram, 12 Nov 09:40" and "(yours)" after "Draft waiting" (Ask 50.2): who drafted it and when it last changed. */
function useWaitingSuffix(rule: RuleView, currentUserId: string | null): string {
  const users = useUserNames([rule.draft?.authorId]);
  const dates = usePlantDates();
  const draft = rule.draft;
  if (!draft) return '';
  const who = draft.authorId ? users.nameOf(draft.authorId) : null;
  const when = draft.updatedAt ? dates.shortDateTime(draft.updatedAt) : null;
  const detail = [who, when].filter(Boolean).join(', ');
  const yours = draft.authorId && draft.authorId === currentUserId ? ' (yours)' : '';
  return `${detail ? ` · ${detail}` : ''}${yours}`;
}

/**
 * The rule page's read-only band (page 50 ruling 25): the rule's name, its kind (with "Not applied yet"), its state,
 * the version in force or "Not activated", and a waiting draft with who drafted it; "Rules ↗" at the far end. No rule
 * selector: the list has no text search. Below 640 px one summary button.
 */
export function RuleBand({ rule, currentUserId }: RuleBandProps) {
  const suffix = useWaitingSuffix(rule, currentUserId);
  const end = (
    <Link to={RULES_LIST_PATH} className="text-sm font-medium text-primary hover:underline" data-testid="rules-list-link">
      Rules
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Rule" summary={`${rule.name} · ${labelOf(RULE_STATE_LABELS, rule.state)}`} end={end} testId="rule-band">
      <div className="flex min-h-9 flex-wrap items-center gap-2 text-sm">
        <strong className="font-semibold" data-testid="rule-band-name">
          {rule.name}
        </strong>
        <RuleKindText kind={rule.kind} />
        <RuleStateBadge state={rule.state} />
        <span>{rule.activeVersion === null ? 'Not activated' : `Version ${rule.activeVersion} in force`}</span>
        {rule.draft && rule.state !== 'retired' && <DraftWaitingBadge suffix={suffix} />}
      </div>
    </PageBand>
  );
}
