/**
 * The Asset reliability analysis pages in work order (page 21 Ask S1 = A): which assets hurt, which causes recur,
 * what is done and did it work. The tab row reads this one list; each page keeps its route.
 */
export const RELIABILITY_PAGES = [
  { key: 'bad-actors', path: '/reliability/bad-actors', label: 'Bad actors' },
  { key: 'causes', path: '/reliability/causes', label: 'Recurring causes' },
  { key: 'portfolio', path: '/reliability/portfolio', label: 'Cause portfolio' },
] as const;

export type ReliabilityPage = (typeof RELIABILITY_PAGES)[number];
