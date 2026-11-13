import { cn } from '@/lib/utils';

/**
 * The tab row of page 10 (Production period), shared by the RCA list and the investigation workspace (C-2): an
 * underlined current tab, one row under a bottom rule that scrolls sideways on a phone (UI review X2), each tab kept
 * whole. The nav needs `relative` so `useSelectedInView` can bring the current tab into view.
 */
export const TAB_ROW_CLASSES = {
  nav: 'relative overflow-x-auto border-b',
  list: '-mb-px flex flex-nowrap gap-x-1',
  item: 'shrink-0',
} as const;

/** The class of one tab link: the current one carries the primary underline. */
export function tabLinkClass(current: boolean): string {
  return cn(
    'inline-block whitespace-nowrap border-b-2 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    current ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
  );
}
