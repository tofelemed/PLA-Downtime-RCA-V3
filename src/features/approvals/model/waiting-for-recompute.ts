import type { ApprovalItem } from '@/api/v2/types/approvals';

/** The words of a stale submission in To approve (owner P02 D11): nobody can decide it until a writer recomputes it. */
export const WAITING_FOR_RECOMPUTE = 'Waiting for recompute';

/** A period revision in review whose inputs changed after submission (the server's `stale` state): not actionable here. */
export const isWaitingForRecompute = (item: Pick<ApprovalItem, 'kind' | 'state'>) => item.kind === 'period-review' && item.state === 'stale';
