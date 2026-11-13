import type { ViewMode } from '@/features/pla-analytics/model/view-modes';

/** The event page's detail views (`?tab=`), in work order (page 30 ruling 24). */
export type EventView = 'details' | 'conflicts' | 'evidence' | 'history' | 'repair' | 'related';

interface EventViewMode extends ViewMode {
  value: EventView;
  /** a view of stops only */
  stopOnly?: boolean;
}

export const EVENT_VIEWS: readonly EventViewMode[] = [
  { value: 'details', label: 'Values' },
  { value: 'conflicts', label: 'Source conflicts' },
  { value: 'evidence', label: 'Evidence' },
  { value: 'history', label: 'History' },
  { value: 'repair', label: 'Repair', stopOnly: true },
  { value: 'related', label: 'Duplicates & repeats', stopOnly: true },
];

/** Links written before E-10 used `?tab=review`; Periods became a card (Ask 30.2), so `?tab=periods` shows Values. */
const ALIASES: Readonly<Record<string, EventView>> = { review: 'conflicts', periods: 'details' };

/** The views an event offers: Repair and Duplicates & repeats for stops only. */
export function viewsOf(isStop: boolean): readonly EventViewMode[] {
  return EVENT_VIEWS.filter((view) => isStop || !view.stopOnly);
}

/** The view a `?tab=` value opens: aliases, then a known view of this event, else Values. */
export function viewOf(raw: string | null, isStop: boolean): EventView {
  const value = raw ? ALIASES[raw] ?? raw : 'details';
  return viewsOf(isStop).find((view) => view.value === value)?.value ?? 'details';
}

/** The view after `view` in work order (the foot strip's "Next"), none after the last. */
export function nextViewOf(view: EventView, isStop: boolean): EventViewMode | null {
  const views = viewsOf(isStop);
  const index = views.findIndex((entry) => entry.value === view);
  return views[index + 1] ?? null;
}

/** The label of a view ("Values", "Source conflicts", …). */
export function viewLabel(view: EventView): string {
  return EVENT_VIEWS.find((entry) => entry.value === view)?.label ?? 'Values';
}
