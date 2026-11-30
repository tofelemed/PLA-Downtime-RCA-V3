import { isInstant } from '../time/instant';
import { isWallTimeMissing } from '../time/wall-instant';
import { appliesOn } from './calendar-definition';
import { CalendarDefinition, CalendarDefinitionError } from './calendar.types';
import { addDays, normalizeTime } from './wall-clock';

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/** A year of dates covers every DST transition a zone has under its current rules. */
const GAP_SCAN_DAYS = 366;

/**
 * Rules a calendar definition must meet when it is written (create, update, publish of a draft in
 * `calendar-versions.service`), on top of `assertCalendarDefinition`. Generating shifts for a stored version
 * never calls this: published versions are immutable and must keep generating (A04).
 */
export function assertNewCalendarRules(definition: CalendarDefinition): void {
  for (const exclusion of definition.exclusions) {
    if (!isInstant(exclusion.from) || !isInstant(exclusion.to)) {
      throw new CalendarDefinitionError(
        'INVALID_EXCLUSION',
        'exclusion instants need seconds and an offset',
      );
    }
  }
  assertDayStartOnShiftStart(definition);
}

/**
 * T06 (Task 1.5): the operational day starts when a shift starts. Checked per ISO weekday: on every weekday
 * on which at least one template applies, one of those templates starts at `operationalDayStart`.
 */
export function assertDayStartOnShiftStart(
  definition: CalendarDefinition,
): void {
  const dayStart = normalizeTime(definition.operationalDayStart);
  for (let weekday = 1; weekday <= 7; weekday += 1) {
    const applying = definition.shiftTemplates.filter((template) =>
      appliesOn(template, weekday),
    );
    const starts = applying.map((t) => normalizeTime(t.startLocal));
    if (applying.length > 0 && !starts.includes(dayStart)) {
      throw new CalendarDefinitionError(
        'DAY_START_OFF_SHIFT_BOUNDARY',
        `the operational day must start when a shift starts (${dayStart} on ${WEEKDAYS[weekday - 1]})`,
      );
    }
  }
}

/**
 * The day start must exist on the wall clock of the plant zone (Task 1.5 ruling): a day start inside a
 * spring-forward gap (e.g. 02:30 in America/New_York) would start one production day an hour late. Every
 * date of a year from `effectiveFrom` is checked, which covers each transition of the zone's current rules.
 */
export function assertDayStartExists(
  definition: CalendarDefinition,
  effectiveFrom: string,
): void {
  const dayStart = normalizeTime(definition.operationalDayStart);
  for (let step = 0; step < GAP_SCAN_DAYS; step += 1) {
    const date = addDays(effectiveFrom, step);
    if (isWallTimeMissing(date, dayStart, definition.timezone)) {
      throw new CalendarDefinitionError(
        'DAY_START_IN_DST_GAP',
        `the operational day start ${dayStart} does not exist on ${date} in ${definition.timezone} (the clocks jump over it); choose a time outside the daylight-saving change`,
      );
    }
  }
}
