import { cn } from '@/lib/utils';

/**
 * One tab look app-wide (design system §13 rule 7, the PLA / Downtime page nav), shared by the production period
 * (page 10), the RCA list and the investigation workspace (C-2): one row under a bottom rule that scrolls sideways on a
 * phone (UI review X2), each tab kept whole. The nav needs `relative` so `useSelectedInView` can bring the current tab
 * into view.
 */
export const TAB_ROW_CLASSES = {
  nav: 'relative overflow-x-auto border-b pb-2',
  list: 'flex flex-nowrap gap-1',
  item: 'shrink-0',
} as const;

/** The class of one tab link: the current one is the selected surface with primary text (§13 rule 7). */
export function tabLinkClass(current: boolean): string {
  return cn(
    'inline-block whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    current ? 'bg-surface-selected font-semibold text-action-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
  );
}
