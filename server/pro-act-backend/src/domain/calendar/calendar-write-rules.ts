import { isInstant } from '../time/instant';
import { CalendarDefinition, CalendarDefinitionError } from './calendar.types';

/**
 * Rules a calendar definition must meet when it is written (create, update, publish in
 * `calendar-versions.service`), on top of `assertCalendarDefinition`. Generating shifts for a stored version
 * never calls this: published versions are immutable and must keep generating (A04). Task 1.5 adds the
 * day-start rule here.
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
}
