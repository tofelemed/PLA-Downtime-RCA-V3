import type { ViewMode } from '@/features/pla-analytics/model/view-modes';

/** The event page's detail views (`?tab=`), in work order (page 30 ruling 24). */
export type EventView = 'details' | 'conflicts' | 'evidence' | 'history' | 'repair' | 'related';

interface EventViewMode extends ViewMode {
  value: EventView;
  /** a view of stops only */
  stopOnly?: boolean;
  /**
   * owner 13 Dec 2026 (Ruling): a record for audit and support, not for daily work — the raw source deliveries and the
   * revision trail; shown to the audit-log readers (administrators, manager approvers) only
   */
  auditOnly?: boolean;
}

export const EVENT_VIEWS: readonly EventViewMode[] = [
  { value: 'details', label: 'Values' },
  { value: 'conflicts', label: 'Source conflicts' },
  { value: 'evidence', label: 'Evidence', auditOnly: true },
  { value: 'history', label: 'History', auditOnly: true },
  { value: 'repair', label: 'Repair', stopOnly: true },
  { value: 'related', label: 'Duplicates & repeats', stopOnly: true },
];

/** Links written before E-10 used `?tab=review`; Periods became a label (Ask 30.2), so `?tab=periods` shows Values. */
const ALIASES: Readonly<Record<string, EventView>> = { review: 'conflicts', periods: 'details' };

/** Who reads the event: a stop gets Repair and Duplicates & repeats; an audit reader gets Evidence and History. */
export interface ViewAudience {
  isStop: boolean;
  /** holds an audit-log reading role (`canViewAuditLogs`); default true */
  audit?: boolean;
}

/** The views an event offers its reader. */
export function viewsOf({ isStop, audit = true }: ViewAudience): readonly EventViewMode[] {
  return EVENT_VIEWS.filter((view) => (isStop || !view.stopOnly) && (audit || !view.auditOnly));
}

/** The view a `?tab=` value opens: aliases, then a known view of this event for this reader, else Values. */
export function viewOf(raw: string | null, audience: ViewAudience): EventView {
  const value = raw ? ALIASES[raw] ?? raw : 'details';
  return viewsOf(audience).find((view) => view.value === value)?.value ?? 'details';
}

/** The label of a view ("Values", "Source conflicts", …). */
export function viewLabel(view: EventView): string {
  return EVENT_VIEWS.find((entry) => entry.value === view)?.label ?? 'Values';
}
