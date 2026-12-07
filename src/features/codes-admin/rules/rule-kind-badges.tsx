import type { RuleKind, RuleView } from '@/api/v2/types/rules';
import { labelOf, RULE_KIND_LABELS, RULE_STATE_LABELS } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';

/** The kind's one name (ruling 12); every kind left after P6 is applied, so none carries "Not applied yet". */
export function RuleKindText({ kind }: { kind: RuleKind }) {
  return <span>{labelOf(RULE_KIND_LABELS, kind)}</span>;
}

const STATE_TONES: Readonly<Record<RuleView['state'], StatusTone>> = { draft: 'neutral', active: 'info', retired: 'neutral' };

/** The rule's state: Active info with its glyph, Draft and Retired neutral (ruling 11; design system §13 rule 5). */
export function RuleStateBadge({ state }: { state: RuleView['state'] }) {
  const tone = STATE_TONES[state];
  return (
    <StatusBadge tone={tone} icon={tone === 'info' ? toneIcon('info') : undefined} data-testid="rule-state">
      {labelOf(RULE_STATE_LABELS, state)}
    </StatusBadge>
  );
}

/** A draft waiting for a second person (info: waiting for approval is like submitted), with who and when on the band. */
export function DraftWaitingBadge({ suffix }: { suffix?: string }) {
  return (
    <StatusBadge tone="info" data-testid="draft-waiting">
      Draft waiting{suffix ?? ''}
    </StatusBadge>
  );
}

/** The rule list's State cell: the state and, on a rule in force, "Draft waiting" while a newer draft waits. */
export function RuleStateBadges({ rule }: { rule: Pick<RuleView, 'state' | 'draft'> }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <RuleStateBadge state={rule.state} />
      {rule.draft && rule.state !== 'draft' && <DraftWaitingBadge />}
    </span>
  );
}
