import { cn } from '@/lib/utils';
import { boxSizeClass, type ControlPlace } from '../controls/control-place';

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

/**
 * opt-in, the Setup area tab row (UI review 47.8): the tabs snap to their start, so a scrolled row never stops on half a
 * tab, and while the row overflows the side that has more tabs fades out under a mask (alpha only, no colour value). The
 * row sets `data-more-start` / `data-more-end` from its measured overflow.
 */
export const TAB_ROW_EDGE_CLASSES = {
  nav: cn(
    'snap-x snap-mandatory',
    'data-[more-end]:[mask-image:linear-gradient(to_right,black_calc(100%_-_2rem),transparent)]',
    'data-[more-start]:[mask-image:linear-gradient(to_left,black_calc(100%_-_2rem),transparent)]',
    'data-[more-start]:data-[more-end]:[mask-image:linear-gradient(to_right,transparent,black_2rem,black_calc(100%_-_2rem),transparent)]',
  ),
  item: 'snap-start',
} as const;

/**
 * The class of one tab link: the current one is the selected surface with primary text (§13 rule 7). In a page header
 * (`place`) the tab is the place's control size (owner 14 Dec 2026: 32 px, 13 px text); under the header it keeps the
 * tab-row look.
 */
export function tabLinkClass(current: boolean, place: ControlPlace | null = null): string {
  return cn(
    'whitespace-nowrap rounded-md font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    place ? cn('inline-flex items-center', boxSizeClass(place)) : 'inline-block px-3 py-2 text-sm',
    current ? 'bg-surface-selected font-semibold text-action-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
  );
}
