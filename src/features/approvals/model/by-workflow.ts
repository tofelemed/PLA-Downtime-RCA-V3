import type { ApprovalItem } from '@/api/v2/types/approvals';
import { isWaitingForRecompute, WAITING_FOR_RECOMPUTE } from './waiting-for-recompute';

/** The heading row a record sits under: its workflow, or "Waiting for recompute" for a stale submission (owner P02 D11). */
export const workflowGroupOf = (item: ApprovalItem) => (isWaitingForRecompute(item) ? WAITING_FOR_RECOMPUTE : item.kindLabel);

/**
 * The page's rows run by workflow, each workflow where its oldest record waits (the page is oldest first) and its rows
 * in the server's order, so the table names each workflow once in a heading row; the submissions waiting for recompute
 * (nothing to decide) come last, under their own heading.
 */
export function byWorkflow(rows: readonly ApprovalItem[]): ApprovalItem[] {
  const groups = new Map<string, ApprovalItem[]>();
  rows.forEach((item) => {
    const key = isWaitingForRecompute(item) ? '' : item.kind;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  });
  const waiting = groups.get('') ?? [];
  groups.delete('');
  return [...[...groups.values()].flat(), ...waiting];
}
