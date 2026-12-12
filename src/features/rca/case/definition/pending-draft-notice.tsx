import { Link, useLocation } from 'react-router-dom';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useCaseWorkspace } from '../case-context';
import { retainedDefinitionDrafts } from './retained-definition-drafts';
import { useRcaDraftOwner } from './use-definition-draft';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

/**
 * QA L4, page 19 ruling 7: on the other tabs of the workspace, a warning note under the case strip says that unsaved
 * definition edits are kept as a draft for this session, with a link back to save or discard them (the definition
 * page offers both). Words kept.
 */
export function PendingDraftNotice() {
  const { rca, basePath, readOnly } = useCaseWorkspace();
  const owner = useRcaDraftOwner();
  const { pathname, state } = useLocation();
  if (readOnly || pathname.endsWith('/definition') || !retainedDefinitionDrafts.read(owner, rca.id)) return null;
  return (
    <WarningNote lead="Unsaved changes to the definition are kept as a draft for this session." testId="pending-definition-draft">
      <Link className={cn(LINK_CLASS, 'font-medium')} to={`${basePath}/definition`} state={state}>
        Open the definition to save or discard them
      </Link>
    </WarningNote>
  );
}
