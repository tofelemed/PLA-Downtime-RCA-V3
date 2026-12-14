import type { RuleView } from '@/api/v2/types/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { useEditMode } from '../hooks/use-edit-mode';
import { draftOf } from '../model/rule-form';
import { RuleActivateAction, RuleRetireAction } from './rule-actions';

export interface RulePageActionsProps {
  rule: RuleView;
  views: readonly ViewMode[];
  view: string;
  currentUserId: string | null;
}

const NESTED_REASON = 'This definition has nested groups; the builder edits one level.';
const EDIT_REASON_ID = 'rule-edit-reason';

/** "Edit" (grey) for rule authors on a rule that is not retired; a definition with nested groups says why it is closed. */
function EditButton({ rule }: { rule: RuleView }) {
  const { canAuthorRules } = useCapabilities();
  const edit = useEditMode();
  if (!canAuthorRules || rule.state === 'retired') return null;
  const definition = rule.draft?.definition ?? rule.activeDefinition;
  const nested = definition ? draftOf({ kind: rule.kind, name: rule.name, description: '', priority: '0' }, definition).nested : false;
  return (
    <>
      <DisabledReason id={EDIT_REASON_ID} reason={nested ? NESTED_REASON : null} />
      <Button variant="secondary" onClick={edit.start} disabled={nested} aria-describedby={nested ? EDIT_REASON_ID : undefined} data-testid="rule-edit">
        Edit
      </Button>
    </>
  );
}

/**
 * Top right of a rule's page (owner 14 Dec 2026): the views, then "Retire rule…" (grey, rule approvers), "Edit" (grey,
 * rule authors, while the definition is read) and "Activate draft…" (primary, a second person; the author sees it
 * closed with the reason).
 */
export function RulePageActions({ rule, views, view, currentUserId }: RulePageActionsProps) {
  const edit = useEditMode();
  const editing = edit.editing && view === 'builder';
  return (
    <>
      <ViewRow param="tab" options={views} label="Views of this rule" reset={['edit']} />
      <RuleRetireAction rule={rule} />
      {!editing && <EditButton rule={rule} />}
      <RuleActivateAction rule={rule} currentUserId={currentUserId} />
    </>
  );
}
