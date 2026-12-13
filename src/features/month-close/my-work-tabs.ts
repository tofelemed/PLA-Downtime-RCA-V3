/** Tabs of "My work" (UX audit §5.7), kept in the URL as `?tab=`; the reader's first tab has none (page 36 ruling 2). */
export const MY_WORK_TABS = [
  { key: 'approve', label: 'To approve' },
  { key: 'periods', label: 'Periods' },
  { key: 'rca-actions', label: 'RCA actions' },
  { key: 'tasks', label: 'Tasks' },
] as const;

export type MyWorkTabEntry = (typeof MY_WORK_TABS)[number];
export type MyWorkTab = MyWorkTabEntry['key'];

const MY_WORK_PATH = '/my-queue';

/** The address of the To approve tab, whatever the reader's first tab (`/approvals` and the header badge lead here). */
export const TO_APPROVE_PATH = `${MY_WORK_PATH}?tab=approve`;

/** What decides a reader's tabs: the approvals they decide, the analysis screens and a period role (prepare or approve periods). */
export interface MyWorkReader {
  canReachApprovals: boolean;
  canViewAnalysis: boolean;
  hasPeriodRole: boolean;
}

/**
 * The first of the work tabs (Periods · RCA actions · Tasks): Periods for a reader who prepares or approves periods
 * (page 36 Ask 1, ruling 19), else RCA actions, where the work of a reader without a period role is.
 */
const firstWorkTab = ({ canViewAnalysis, hasPeriodRole }: MyWorkReader): MyWorkTab => (canViewAnalysis && hasPeriodRole ? 'periods' : 'rca-actions');

/** The reader's first tab: To approve for a reader who decides approvals (owner 13 Dec 2026), else the first work tab. */
export function defaultTabFor(reader: MyWorkReader): MyWorkTab {
  return reader.canReachApprovals ? 'approve' : firstWorkTab(reader);
}

/**
 * The reader's tab row: To approve first and only for who decides approvals (owner 13 Dec 2026); operators have no period
 * work, so no Periods (Marun E2E owner rule); of the other tabs the reader's own first comes first, so a reader without a
 * period role reads RCA actions · Periods · Tasks (UI review 36.3, owner Ask 1 (b) over ruling 2).
 */
export function myWorkTabsFor(reader: MyWorkReader): readonly MyWorkTabEntry[] {
  const work = MY_WORK_TABS.filter((tab) => tab.key !== 'approve' && (reader.canViewAnalysis || tab.key !== 'periods'));
  const first = firstWorkTab(reader);
  const ordered = [...work.filter((tab) => tab.key === first), ...work.filter((tab) => tab.key !== first)];
  return reader.canReachApprovals ? [MY_WORK_TABS[0], ...ordered] : ordered;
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
