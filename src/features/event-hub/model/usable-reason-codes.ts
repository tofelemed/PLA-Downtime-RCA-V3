import type { PickableCode } from '@/features/ux-kit/reason-code-picker/reason-code-options';

/**
 * D-P7-5: what the reason picker offers for one event — the codes the server lists as usable at the event start
 * (`usableAt`: active, in force, leaves) and, from the library, the groups above them so the tree keeps its
 * headings. The browser checks no effectivity itself.
 */
export function usablePickerCodes<T extends PickableCode>(library: readonly T[], usable: readonly T[]): T[] {
  const byId = new Map(library.map((c) => [c.id, c]));
  const kept = new Map(usable.map((c) => [c.id, c]));
  for (const leaf of usable) {
    let parent = leaf.parentId ? byId.get(leaf.parentId) : undefined;
    while (parent && !kept.has(parent.id)) {
      kept.set(parent.id, parent);
      parent = parent.parentId ? byId.get(parent.parentId) : undefined;
    }
  }
  const order = library.filter((c) => kept.has(c.id));
  const missing = usable.filter((c) => !byId.has(c.id));
  return [...order, ...missing];
}
