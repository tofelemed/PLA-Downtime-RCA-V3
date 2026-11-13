/**
 * The Asset reliability analysis pages in work order (page 21 Ask S1 = A): which assets hurt, which causes recur,
 * what is done and did it work. The tab row and the foot strip read this one list; each page keeps its route.
 */
export const RELIABILITY_PAGES = [
  { key: 'bad-actors', path: '/reliability/bad-actors', label: 'Bad actors' },
  { key: 'causes', path: '/reliability/causes', label: 'Recurring causes' },
  { key: 'portfolio', path: '/reliability/portfolio', label: 'Cause portfolio' },
] as const;

export type ReliabilityPage = (typeof RELIABILITY_PAGES)[number];

/** The tab after the page at `path` (ruling S12); none after the last tab or for a path outside the row. */
export function nextReliabilityPage(path: string): ReliabilityPage | undefined {
  const index = RELIABILITY_PAGES.findIndex((page) => page.path === path);
  return index < 0 ? undefined : RELIABILITY_PAGES[index + 1];
}
