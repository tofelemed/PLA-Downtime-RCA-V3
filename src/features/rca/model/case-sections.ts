import type { RcaCaseView } from '@/api/v2/types/rca';

/** One tab of the investigation workspace: its path under `/rca/<id>`, its label and the test id specs read. */
export interface CaseSection {
  path: '' | '/evidence' | '/analysis' | '/actions' | '/history';
  label: string;
  testId: string;
}

/**
 * The five tabs in RCA order (owner P03 D8): why this case and what next · what we know (evidence items and linked
 * records) · why it happened · what we will do · what changed. "Did it work" is on Overview.
 */
export const CASE_SECTIONS: readonly CaseSection[] = [
  { path: '', label: 'Overview', testId: 'tab-overview' },
  { path: '/evidence', label: 'Evidence', testId: 'tab-evidence' },
  { path: '/analysis', label: 'Analysis', testId: 'tab-analysis' },
  { path: '/actions', label: 'Actions', testId: 'tab-actions' },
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

/** Old `/links` (Links & outcome, page 19): its outcome is on Overview now, its links on Evidence › Linked records (D8). */
export function linksRedirectOf(basePath: string, search: string, hash: string): string {
  if (hash === '#outcome') return `${basePath}${search}#outcome`;
  return `${basePath}/evidence${search}${hash || '#links'}`;
}

/** "Opened 18 Oct · target 30 Nov · closed 18 Oct": the set dates only (ruling 6), sentence case. */
export function caseDatesText(rca: Pick<RcaCaseView, 'createdAt' | 'targetCloseDate' | 'actualCloseDate'>, day: (value: string) => string): string {
  const parts = [`Opened ${day(rca.createdAt)}`];
  if (rca.targetCloseDate) parts.push(`target ${day(rca.targetCloseDate)}`);
  if (rca.actualCloseDate) parts.push(`closed ${day(rca.actualCloseDate)}`);
  return parts.join(' · ');
}

/**
 * Navigation state an investigation is opened with: the RCA list's query, so the title's parent link returns to the list
 * as the user left it (ruling 3). The tabs and the selector carry it on.
 */
export interface CaseNavState {
  rcaListSearch?: string;
}

/** The title's parent link: `/rca` with the list's query when the investigation was opened from it (a query only). */
export function listExitOf(state: unknown): string {
  const search = (state as CaseNavState | null)?.rcaListSearch;
  return typeof search === 'string' && search.startsWith('?') ? `/rca${search}` : '/rca';
}
