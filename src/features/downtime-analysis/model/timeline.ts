import type { ProductionEventView } from '@/api/v2/types/events';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';

/** One bar of the stop timeline, positioned as a share of the window width (drawing only). */
export interface TimelineSegment {
  event: ProductionEventView;
  /** 0..100 */
  left: number;
  /** 0..100, at least a hairline so short stops stay clickable */
  width: number;
  unknown: boolean;
  open: boolean;
}

export interface TimelineRow {
  unitId: string;
  segments: TimelineSegment[];
}

interface Window {
  from: string;
  to: string;
}

const MIN_WIDTH = 0.4;

/** Where an event ends on the chart: its end, or the server's `asOf` while it is still ongoing. */
function endOf(event: ProductionEventView): number {
  return Date.parse(event.endTime ?? event.asOf);
}

/** A bar clipped to the window; a minimum-width bar at the window's end is moved left so it stays inside the row. */
function segmentOf(event: ProductionEventView, from: number, span: number): TimelineSegment | null {
  const start = Math.max(Date.parse(event.startTime), from);
  const end = Math.min(endOf(event), from + span);
  if (end <= start) return null;
  const width = Math.max(((end - start) / span) * 100, MIN_WIDTH);
  const left = Math.min(((start - from) / span) * 100, 100 - width);
  return { event, left, width, unknown: event.classification.scheduleClass === 'unknown', open: event.isOpen };
}

/**
 * Rows of the timeline: one per unit, in unit-name order (then id), the stops of the window clipped to it and placed
 * as a share of the window (page 14 ruling 19). This is layout of loaded intervals, not a duration figure (those come
 * from the reports); unknown schedule class is drawn hatched.
 */
export function timelineRows(events: readonly ProductionEventView[], window: Window, nameOf: (unitId: string) => string): TimelineRow[] {
  const from = Date.parse(window.from);
  const span = Date.parse(window.to) - from;
  if (!(span > 0)) return [];
  const rows = new Map<string, TimelineSegment[]>();
  for (const event of events) {
    const segment = segmentOf(event, from, span);
    if (segment) rows.set(event.unitId, [...(rows.get(event.unitId) ?? []), segment]);
  }
  return [...rows.entries()]
    .map(([unitId, segments]) => ({ unitId, name: nameOf(unitId), segments: segments.sort((a, b) => a.left - b.left) }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.unitId.localeCompare(b.unitId))
    .map(({ unitId, segments }) => ({ unitId, segments }));
}

/** What a bar's tooltip and accessible name need: names and the plant's date and duration words. */
export interface SegmentFormat {
  unitName: (unitId: string) => string;
  dateTime: (iso: string) => string;
  duration: (seconds: number | null) => string;
  reasonName: (reasonId: string | null) => string;
}

/**
 * A bar in words (page 14 ruling 20): "HDPE Extruder 1 · 29 Oct 09:30 · 12 min · Unplanned · ELEC-TRIP · Electrical
 * trip"; an ongoing stop reads "Ongoing 1 h 20 min" (the server's elapsed time), an uncoded one "Not coded".
 */
export function segmentText(event: ProductionEventView, fmt: SegmentFormat): string {
  const length = event.isOpen ? `Ongoing ${fmt.duration(event.elapsedSeconds)}` : fmt.duration(event.durationSeconds);
  const reason = event.states.coding === 'uncoded' || !event.reasonCodeId ? 'Not coded' : fmt.reasonName(event.reasonCodeId);
  return [fmt.unitName(event.unitId), fmt.dateTime(event.startTime), length, labelOf(SCHEDULE_CLASS_LABELS, event.classification.scheduleClass), reason].join(' · ');
}

/** The start of the oldest loaded stop: where the drawing stops while older stops are not loaded (ruling 17). */
export function oldestStart(events: readonly ProductionEventView[]): string | null {
  let oldest: string | null = null;
  for (const event of events) {
    if (oldest === null || Date.parse(event.startTime) < Date.parse(oldest)) oldest = event.startTime;
  }
  return oldest;
}

/** Where that start sits on the window (0..100); null when it is not inside it. */
export function boundaryLeft(oldest: string | null, window: Window): number | null {
  if (!oldest) return null;
  const from = Date.parse(window.from);
  const span = Date.parse(window.to) - from;
  const left = ((Date.parse(oldest) - from) / span) * 100;
  return span > 0 && left > 0 && left < 100 ? left : null;
}
