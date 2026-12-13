import type { BackTarget } from '../hooks/use-back-target';

/**
 * "Revision 6" for the event page's label row (page 30 ruling 7): the newest revision the History view lists — not the
 * row's version counter (`rowVersion`), which also moves on bookkeeping writes; null without the history yet.
 */
export function revisionText(latestRevision: number | null): string | null {
  return latestRevision === null ? null : `Revision ${latestRevision}`;
}

/**
 * The page header's parent link (owner 13 Dec 2026): the page the event was opened from, with its filters; the events
 * list reads "Events" (the sidebar's name), an analysis page keeps its own title ("Stops & timeline").
 */
export function eventParentOf(back: BackTarget): BackTarget {
  return back.label === 'Event Hub' ? { to: back.to, label: 'Events' } : back;
}

/** "1 period", "3 periods", "20+ periods" while more pages exist, "No period" when none overlaps the event. */
export function periodsText(count: number, more: boolean): string {
  if (more) return `${count}+ periods`;
  if (count === 0) return 'No period';
  return count === 1 ? '1 period' : `${count} periods`;
}
