import type { ApprovalItem } from '@/api/v2/types/approvals';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { approvalStateText } from '../approval-state-cell';

/**
 * Who asked: the person's name as the server read it, "Former user" for an id the plant no longer knows, "System" for
 * an automatic request such as a suggested duplicate stop; never "User <id>" (DECISIONS 2026-10-18 actor words).
 */
export const requesterText = (item: Pick<ApprovalItem, 'authorId' | 'authorName'>): string => resolvedActorText(item.authorId, item.authorName);

/**
 * The decision card's head line (page 42 ruling 6): "Requested by Charlotte Evans · created 12 Nov 07:54 · decided by
 * Manager (approver)" — the requester, the inbox's word for the record's creation time, and the approval roles.
 */
export function requestLineOf(item: Pick<ApprovalItem, 'authorId' | 'authorName' | 'createdAt' | 'state' | 'requiredRoles'>, shortDateTime: (iso: string) => string): string {
  const roles = approvalStateText(item).roles;
  return [`Requested by ${requesterText(item)}`, `created ${shortDateTime(item.createdAt)}`, roles ? `decided by ${roles}` : null].filter(Boolean).join(' · ');
}
