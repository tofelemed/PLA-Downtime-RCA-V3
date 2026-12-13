import { Navigate, useLocation } from 'react-router-dom';
import { TO_APPROVE_PATH } from '@/features/month-close/my-work-tabs';

/** `/approvals?kind=x` → `/my-queue?tab=approve&kind=x`: the old address's query and hash kept, its own `tab` dropped. */
function toApproveAddress(search: string, hash = ''): string {
  const target = new URL(TO_APPROVE_PATH, 'http://app');
  for (const [key, value] of new URLSearchParams(search)) if (key !== 'tab') target.searchParams.append(key, value);
  return `${target.pathname}${target.search}${hash}`;
}

/**
 * `/approvals`: Pending approvals is My work's To approve tab since owner 13 Dec 2026, so the old address (bookmarks,
 * `?kind=` links of other pages) redirects there with its query. The approval pages `/approvals/:kind/:id` stay.
 */
export function ApprovalInboxPage() {
  const { search, hash } = useLocation();
  return <Navigate to={toApproveAddress(search, hash)} replace />;
}
