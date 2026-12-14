import type { RcaCaseView } from '@/api/v2/types/rca';

/** QA H1, P03 D5: the label row's lock label for RCA writers on a closed investigation (Reopen… is in the header). */
export const CLOSED_CASE_NOTICE = 'Closed: read only';

/** Why a reader sees "Read only", on hover and focus of the lock label (P03 D5). */
export const READ_ONLY_REASON =
  'Reliability engineers and manager approvers change investigations; action owners update their own actions on Actions.';

/** Why a writer reads "Closed: read only", on hover of the lock label (P03 D5, sample 18). */
export const CLOSED_REASON = 'Reopen with a reason; an independent manager approver decides.';

/** The investigation's closure was approved: it is frozen (the server answers 409 CASE_CLOSED). */
export const isClosedCase = (rca: Pick<RcaCaseView, 'status'>): boolean => rca.status === 'Closed';

/** The workspace's access: nothing is editable on a closed investigation; its workflow (Reopen) still is. */
export function workspaceAccess(rca: Pick<RcaCaseView, 'status'>, canWriteRca: boolean): { readOnly: boolean; canWrite: boolean; closed: boolean } {
  const closed = isClosedCase(rca);
  return { readOnly: !canWriteRca || closed, canWrite: canWriteRca, closed };
}
