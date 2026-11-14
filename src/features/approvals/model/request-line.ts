import type { ApprovalItem } from '@/api/v2/types/approvals';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { approvalStateText } from '../approval-state-cell';

/**
 * Who asked: the person's name as the server read it, "Former user" for an id the plant no longer knows, "System" for
 * an automatic request such as a suggested duplicate stop; never "User <id>" (DECISIONS 2026-10-18 actor words).
 */
export const requesterText = (item: Pick<ApprovalItem, 'authorId' | 'authorName'>): string => resolvedActorText(item.authorId, item.authorName);

type RequestLineItem = Pick<ApprovalItem, 'authorId' | 'authorName' | 'createdAt' | 'state' | 'requiredRoles'> & Partial<Pick<ApprovalItem, 'outcome'>>;

/** Who decides: the person on a decided record; on a pending one the roles that are to decide it (UI review 42.2). */
function deciderText(item: RequestLineItem): string | null {
  if (item.outcome) return `decided by ${resolvedActorText(item.outcome.decidedBy, item.outcome.decidedByName)}`;
  const roles = approvalStateText(item).roles;
  return roles ? `to be decided by ${roles}` : null;
}

/**
 * The decision card's head line (page 42 ruling 6): "Requested by Charlotte Evans · created 12 Nov 07:54 · to be decided
 * by Manager (approver)" — the requester, the inbox's word for the record's creation time, and who decides: the roles
 * while it is pending, the person once decided (UI review 42.2, controller ruling).
 */
export function requestLineOf(item: RequestLineItem, shortDateTime: (iso: string) => string): string {
  return [`Requested by ${requesterText(item)}`, `created ${shortDateTime(item.createdAt)}`, deciderText(item)].filter(Boolean).join(' · ');
}
