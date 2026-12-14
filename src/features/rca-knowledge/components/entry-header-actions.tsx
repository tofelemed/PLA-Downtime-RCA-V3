import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import type { EntryCommands } from '../hooks/use-entry-commands';
import { useKnowledgePermissions } from '../use-knowledge-permissions';
import { EntrySelect } from './entry-select';
import { PublishButton, ShareButton } from './knowledge-actions';

export interface EntryHeaderActionsProps {
  entryId: string;
  /** null while the entry loads or when it cannot be read: the dropdown stays, the commands wait for the entry */
  entry: RcaKnowledgeView | null;
  knowledgeSearch: string | undefined;
  unitId: string | null;
  commands: EntryCommands;
}

/**
 * The entry page's header, top right (owner P03 D5–D6, as the investigation's): the entry dropdown, then Share (grey) and
 * Publish (primary on a draft) or Unpublish (grey). Roles that may not use a command see it disabled with the reason on
 * hover (owner 15 Dec, as "New investigation"); the server checks every command again.
 */
export function EntryHeaderActions({ entryId, entry, knowledgeSearch, unitId, commands }: EntryHeaderActionsProps) {
  const { canPublish, canShare } = useKnowledgePermissions();
  return (
    <>
      <EntrySelect entryId={entryId} title={entry?.title ?? null} knowledgeSearch={knowledgeSearch} unitId={unitId} />
      {entry && <ShareButton entry={entry} commands={commands} allowed={canShare} />}
      {entry && <PublishButton entry={entry} commands={commands} allowed={canPublish} />}
    </>
  );
}
