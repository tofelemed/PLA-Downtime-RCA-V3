/**
 * P4 review #2: how the HDPE-TRAIN seeder recognises the corrected calendar and crew rotations on a plant that already
 * exists, so it supersedes an older setup (3 × 8 h, a 00:00 Extruder1 override, other cycles) instead of keeping it.
 */
import { SHIFTS } from './train-catalog';

export const DAY_START = '06:00';

export interface CalendarVersionRow {
  id: string;
  unitId: string | null;
  version: number;
  state: string;
  effectiveFrom: string;
  operationalDayStart: string;
  shiftTemplates: ReadonlyArray<{
    name: string;
    startLocal: string;
    endLocal: string;
  }>;
}

export interface RotationRow {
  pattern: { anchorDate: string; cycle: ReadonlyArray<string | null> };
}

const hhmm = (time: string) => time.slice(0, 5);

/** 2 × 12 h Day / Night from 06:00, with the production day starting at 06:00. */
export function isCorrectedCalendar(version: CalendarVersionRow): boolean {
  if (hhmm(version.operationalDayStart) !== DAY_START) return false;
  const templates = version.shiftTemplates;
  return (
    templates.length === SHIFTS.length &&
    SHIFTS.every((shift) =>
      templates.some(
        (t) =>
          t.name === shift.name &&
          hhmm(t.startLocal) === shift.startLocal &&
          hhmm(t.endLocal) === shift.endLocal,
      ),
    )
  );
}

/** The highest published version of the site calendar (unitId null) or of one unit's override. */
export function inForceVersion(
  versions: readonly CalendarVersionRow[],
  unitId: string | null,
): CalendarVersionRow | undefined {
  return versions
    .filter((v) => v.unitId === unitId && v.state === 'published')
    .reduce<
      CalendarVersionRow | undefined
    >((best, v) => (!best || v.version > best.version ? v : best), undefined);
}

/** The crew already rotates on this anchor and cycle. */
export function rotationMatches(
  rotation: RotationRow,
  spec: { cycle: ReadonlyArray<string | null>; anchorDate: string },
): boolean {
  const { anchorDate, cycle } = rotation.pattern;
  return (
    anchorDate === spec.anchorDate &&
    cycle.length === spec.cycle.length &&
    cycle.every((shift, i) => shift === spec.cycle[i])
  );
}
