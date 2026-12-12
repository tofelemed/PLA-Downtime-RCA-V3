import { useState } from 'react';
import type { RcaActionView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { ActionIcon } from '@/lib/icons';
import { actionAnchorOf } from '../model/action-anchor';
import { ActionCancelInfo } from './action-cancel-info';
import { ActionDetails } from './action-details';
import { ActionEditForm } from './action-edit-form';
import { ActionLinks } from './action-links';
import { ActionMeta } from './action-meta';
import { ActionStatusControls } from './action-status-controls';
import { useCanWriteRca } from './use-can-write-rca';

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" variant="outline" onClick={onClick} data-testid="edit-action">
      <ActionIcon.edit aria-hidden="true" className="mr-1 h-4 w-4" />
      Edit
    </Button>
  );
}

/**
 * One action (page 19 rulings 34–36). The head line reads title · status · verification · "Verify now" · "Edit"; the
 * facts line follows (type, owner, due, verifier, method, claim), then the recommendation and task, the cancel record and
 * the "Evidence & effectiveness" disclosure. The row is the deep-link target `#action-<id>`, named in words for the
 * shell's announcement.
 */
export function ActionRow({ action }: { action: RcaActionView }) {
  const canWriteRca = useCanWriteRca();
  const [editing, setEditing] = useState(false);
  const edit = canWriteRca && !editing ? <EditButton onClick={() => setEditing(true)} /> : null;
  return (
    <li id={actionAnchorOf(action.id)} data-highlight-label={`the action "${action.title}"`} className="scroll-mt-24 space-y-3 p-3 text-sm" data-testid="action-row">
      <div className="flex flex-wrap items-center gap-2" data-testid="action-head">
        <h3 className="min-w-0 flex-1 basis-60 font-medium text-heading">{action.title}</h3>
        <ActionStatusControls action={action} end={edit} />
      </div>
      <ActionMeta action={action} />
      <ActionLinks action={action} canWrite={canWriteRca} />
      <ActionCancelInfo action={action} />
      {editing && <ActionEditForm key={action.rowVersion} action={action} onDone={() => setEditing(false)} />}
      <ActionDetails action={action} />
    </li>
  );
}
