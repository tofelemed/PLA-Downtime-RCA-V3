import type { ApprovalItem } from '@/api/v2/types/approvals';

/**
 * The page's rows run by workflow, each workflow where its oldest record waits (the page is oldest first) and its rows
 * in the server's order, so the table names each workflow once in a heading row.
 */
export function byWorkflow(rows: readonly ApprovalItem[]): ApprovalItem[] {
  const groups = new Map<string, ApprovalItem[]>();
  rows.forEach((item) => groups.set(item.kind, [...(groups.get(item.kind) ?? []), item]));
  return [...groups.values()].flat();
}
