import type { RcaCaseView } from '@/api/v2/types/rca';

/** One tab of the investigation workspace: its path under `/rca/<id>`, its label and the test id specs read. */
export interface CaseSection {
  path: '' | '/evidence' | '/analysis' | '/actions' | '/links' | '/history';
  label: string;
  testId: string;
}

/**
 * The six tabs in work order (page 19 Ask 1 A): what it is and needs next · what we know · why it happened · what we
 * will do and whether it worked · what justified it and what it gained · what changed.
 */
export const CASE_SECTIONS: readonly CaseSection[] = [
  { path: '', label: 'Overview', testId: 'tab-overview' },
  { path: '/evidence', label: 'Evidence', testId: 'tab-evidence' },
  { path: '/analysis', label: 'Analysis', testId: 'tab-analysis' },
  { path: '/actions', label: 'Recommendations & actions', testId: 'tab-actions' },
  { path: '/links', label: 'Links & outcome', testId: 'tab-links' },
  { path: '/history', label: 'History', testId: 'tab-history' },
];

/** The part of a pathname after the investigation's base path: '' on Overview, '/evidence/e1' on an item. */
export function subPathOf(pathname: string, basePath: string): string {
  const path = pathname.replace(/\/+$/, '');
  if (path === basePath) return '';
  return path.startsWith(`${basePath}/`) ? path.slice(basePath.length) : '';
}

const under = (subPath: string, path: string) => subPath === path || subPath.startsWith(`${path}/`);

/** The tab a sub-path belongs to: a sub-page carries its tab; the definition and an unknown path are Overview's. */
export function sectionOf(subPath: string): CaseSection {
  return CASE_SECTIONS.find((section) => section.path !== '' && under(subPath, section.path)) ?? CASE_SECTIONS[0];
}

/** The tab after the one a sub-path belongs to, for the foot strip's "Next: …"; none after History (ruling 6). */
export function nextSectionOf(subPath: string): CaseSection | null {
  return CASE_SECTIONS[CASE_SECTIONS.indexOf(sectionOf(subPath)) + 1] ?? null;
}

/** "Opened 18 Oct · target 30 Nov · closed 18 Oct" in the foot strip: the set dates only (ruling 6), sentence case. */
export function caseDatesText(rca: Pick<RcaCaseView, 'createdAt' | 'targetCloseDate' | 'actualCloseDate'>, day: (value: string) => string): string {
  const parts = [`Opened ${day(rca.createdAt)}`];
  if (rca.targetCloseDate) parts.push(`target ${day(rca.targetCloseDate)}`);
  if (rca.actualCloseDate) parts.push(`closed ${day(rca.actualCloseDate)}`);
  return parts.join(' · ');
}

/**
 * Navigation state an investigation is opened with: the RCA list's query, so the band's exit returns to the list as
 * the user left it (ruling 3). The tabs, the selector and the foot strip carry it on.
 */
export interface CaseNavState {
  rcaListSearch?: string;
}

/** The band's main exit: `/rca` with the list's query when the investigation was opened from it (a query only). */
export function listExitOf(state: unknown): string {
  const search = (state as CaseNavState | null)?.rcaListSearch;
  return typeof search === 'string' && search.startsWith('?') ? `/rca${search}` : '/rca';
}
