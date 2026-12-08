import type { ErrorMessage } from './error-message';

/**
 * Calendar versions and the plant's production day (Task 1.5: the calendar version in force owns the day start).
 * Codes whose server reason names the site, units and day starts carry a title only, so the reason is shown as
 * the text.
 */
export const CALENDAR_MESSAGES: Readonly<Record<string, ErrorMessage>> = {
  NO_PUBLISHED_CALENDAR: {
    title: 'Publish the site calendar first',
    text: 'The plant’s site calendar names the production day; unit calendars, other sites and production-day figures follow it.',
  },
  OPERATIONAL_DAY_START_REQUIRED: {
    title: 'Give the day start',
    text: 'The plant has no published calendar yet, so its first calendar says when the production day starts.',
  },
  DAY_START_OFF_SHIFT_BOUNDARY: { title: 'The day must start when a shift starts' },
  DAY_START_IN_DST_GAP: { title: 'That day start does not exist on the daylight-saving day' },
  DAY_START_DIFFERS_FROM_SITE: { title: 'The plant has one production day' },
  DAY_START_DIFFERS_FROM_UNIT_OVERRIDE: { title: 'Unit calendars start the day at another time' },
  // crew rotations (7.2b): the server's reason names the crew, date and shift in the way
  CREW_ROTATION_OVERLAP: { title: 'Another rotation already covers these shifts' },
  ROTATION_STARTED: { title: 'The rotation has started', text: 'Only its end date can change. Set an end date instead of deleting it.' },
};
