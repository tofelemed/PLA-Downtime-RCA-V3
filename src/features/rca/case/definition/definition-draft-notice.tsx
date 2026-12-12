import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { WarningNote } from '@/features/ux-kit/report-look';
import { StatusIcon } from '@/lib/icons';
import type { DefinitionEditorDraft } from './use-definition-draft';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

/** The kept draft can be restored: an info note in the warning note's geometry, its two buttons at its end. */
function RestoreNote({ draft }: { draft: DefinitionEditorDraft }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border-l-[3px] border-info bg-info/10 px-3 py-2 text-sm" data-testid="definition-draft-restore">
      <StatusIcon.info aria-hidden="true" className="h-4 w-4 shrink-0 text-info" />
      <p className="mr-auto min-w-0 flex-1 basis-60">An unsaved definition draft is available for this investigation.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => draft.reset()}>Discard definition draft</Button>
        <Button size="sm" onClick={draft.restore}>Restore definition draft</Button>
      </div>
    </div>
  );
}

/** The session holds as many kept drafts as it may: the others, each with its link and Discard. */
function CapacityNote({ draft }: { draft: DefinitionEditorDraft }) {
  return (
    <WarningNote as="div" lead="The session has reached its retained definition limit." testId="definition-draft-capacity">
      <p className="inline">Save or discard another draft before editing this investigation.</p>
      <ul className="space-y-2">
        {draft.otherDrafts.map((item) => (
          <li key={item.caseId} className="flex flex-wrap items-center gap-2">
            <Link to={`/rca/${item.caseId}/definition`} className={LINK_CLASS}>{item.form.title}</Link>
            <Button size="sm" variant="outline" onClick={() => draft.discardOther(item.caseId)}>Discard draft</Button>
          </li>
        ))}
      </ul>
    </WarningNote>
  );
}

/**
 * The definition draft's notes (page 19 ruling 16): restore or discard a kept draft (info), a changed version or
 * zone and the session's draft limit (warning notes), and the unsaved-changes line. Words and buttons kept.
 */
export function DefinitionDraftNotice({ draft }: { draft: DefinitionEditorDraft }) {
  return (
    <>
      {draft.pending && <RestoreNote draft={draft} />}
      {(draft.dirty || draft.pending) && draft.changed && (
        <WarningNote lead="The investigation or plant timezone changed after these edits began." testId="definition-draft-changed">
          The draft keeps its original version and date basis; a conflicting save will be refused. Discard the draft to load the latest definition.
        </WarningNote>
      )}
      {draft.dirty && <p role="status" className="text-sm text-muted-foreground">Unsaved definition changes. You can leave and restore them during this session; confirming a reload or closing this tab loses them.</p>}
      {draft.atCapacity && <CapacityNote draft={draft} />}
    </>
  );
}
