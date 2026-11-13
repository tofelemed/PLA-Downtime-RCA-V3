import { CLASS_COLOURS } from './class-colours';
import type { ScheduleClass } from './downtime-filters';

/** The stop timeline's drawing constants, shared by its lanes, its axis and its legend (layout only). */
export const TIMELINE_LOOK = {
  /** one 36 px row per unit (D2-2) */
  rowHeight: 36,
  /** the lanes' name column (8 rem; 6 rem on a phone), so the axis starts where the rows do */
  nameClass: 'w-32 shrink-0 max-sm:w-24',
  /** the lanes and the axis keep the same scrollbar gutter, so their time scales line up */
  gutterClass: '[scrollbar-gutter:stable]',
  /** a class's fill (unknown values hatched as Not classified) */
  fillOf: (scheduleClass: string) => (CLASS_COLOURS[scheduleClass as ScheduleClass] ?? CLASS_COLOURS.unknown).fill,
} as const;
