import type { ApprovalItem } from '@/api/v2/types/approvals';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { workspaceLinkOf, type WorkspaceLink } from './model/workspace-links';

/** The record's own page for this reader: the unit page only for those its gate admits (`canManageMasterData`). */
export function useWorkspaceLink(item: ApprovalItem | null | undefined): WorkspaceLink | null {
  const { canManageMasterData } = useCapabilities();
  return item ? workspaceLinkOf(item, { canOpenUnits: canManageMasterData }) : null;
}
