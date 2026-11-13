/** The period page's navigation state a form carries in and hands back: the event origin and the grid's filters. */
export interface PeriodEntryState {
  listSearch?: string;
  gridSearch?: string;
}

const textOf = (state: unknown, key: keyof PeriodEntryState): string | undefined => {
  const value = typeof state === 'object' && state !== null ? (state as Record<string, unknown>)[key] : undefined;
  return typeof value === 'string' ? value : undefined;
};

/**
 * Only the two keys page 10's band exits read; anything else is dropped; undefined when neither is there. The forms
 * opened from the period page (pages 11 and 12) hand it back on Cancel and after saving.
 */
export function entryStateOf(state: unknown): PeriodEntryState | undefined {
  const listSearch = textOf(state, 'listSearch');
  const gridSearch = textOf(state, 'gridSearch');
  if (listSearch === undefined && gridSearch === undefined) return undefined;
  return { ...(listSearch !== undefined && { listSearch }), ...(gridSearch !== undefined && { gridSearch }) };
}
