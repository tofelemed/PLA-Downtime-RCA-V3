import type { RcaCaseView } from '@/api/v2/types/rca';

/** QA H1, page 19 ruling 4: the strip's lock chip for RCA writers on a closed investigation (with "Go to workflow"). */
export const CLOSED_CASE_NOTICE = 'Closed: read only';

/** Page 19 ruling 4: why a reader sees "Read only", on hover and focus of the strip's lock chip. */
export const READ_ONLY_REASON =
  'Reliability engineers and manager approvers change investigations; action owners update their own actions on Recommendations & actions.';

/** The investigation's closure was approved: it is frozen (the server answers 409 CASE_CLOSED). */
export const isClosedCase = (rca: Pick<RcaCaseView, 'status'>): boolean => rca.status === 'Closed';

/** The workspace's access: nothing is editable on a closed investigation; its workflow (Reopen) still is. */
export function workspaceAccess(rca: Pick<RcaCaseView, 'status'>, canWriteRca: boolean): { readOnly: boolean; canWrite: boolean; closed: boolean } {
  const closed = isClosedCase(rca);
  return { readOnly: !canWriteRca || closed, canWrite: canWriteRca, closed };
}
