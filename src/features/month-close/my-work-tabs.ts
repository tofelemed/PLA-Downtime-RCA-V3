/** Tabs of "My work" (UX audit §5.7), kept in the URL as `?tab=`; the reader's first tab has none (page 36 ruling 2). */
export const MY_WORK_TABS = [
  { key: 'periods', label: 'Periods' },
  { key: 'rca-actions', label: 'RCA actions' },
  { key: 'tasks', label: 'Tasks' },
] as const;

export type MyWorkTabEntry = (typeof MY_WORK_TABS)[number];
export type MyWorkTab = MyWorkTabEntry['key'];

const MY_WORK_PATH = '/my-queue';

/** Operators have no period work: their RCA actions and tasks only (Marun E2E owner rule). */
export function myWorkTabsFor({ canViewAnalysis }: { canViewAnalysis: boolean }): readonly MyWorkTabEntry[] {
  return canViewAnalysis ? MY_WORK_TABS : MY_WORK_TABS.filter((tab) => tab.key !== 'periods');
}

/**
 * The reader's first tab (page 36 Ask 1, ruling 19): Periods for a reader who prepares or approves periods, else RCA
 * actions, where the work of a reader without a period role is.
 */
export function defaultTabFor({ canViewAnalysis, hasPeriodRole }: { canViewAnalysis: boolean; hasPeriodRole: boolean }): MyWorkTab {
  return canViewAnalysis && hasPeriodRole ? 'periods' : 'rca-actions';
}

/** The tab a URL names, when the reader has it; otherwise `fallback` (the reader's first tab). */
export function myWorkTabOf(value: string | null, tabs: readonly MyWorkTabEntry[], fallback: MyWorkTab): MyWorkTab {
  return tabs.find((tab) => tab.key === value)?.key ?? fallback;
}

/** The address of a tab: the reader's first tab keeps a bare `/my-queue`; `extra` keys follow (`status`). */
export function myWorkHref(tab: MyWorkTab, first: MyWorkTab, extra: Readonly<Record<string, string>> = {}): string {
  const search = new URLSearchParams({ ...(tab === first ? {} : { tab }), ...extra }).toString();
  return search ? `${MY_WORK_PATH}?${search}` : MY_WORK_PATH;
}

/** The tab after `tab` in the reader's row (the foot strip, ruling 3), or null after the last. */
export function nextTabOf(tabs: readonly MyWorkTabEntry[], tab: MyWorkTab): MyWorkTabEntry | null {
  const index = tabs.findIndex((entry) => entry.key === tab);
  return index < 0 ? null : (tabs[index + 1] ?? null);
}
