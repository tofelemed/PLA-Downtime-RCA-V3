import { formatDateTime, type CalendarPreference } from '@/lib/dates';

/** Now, in the plant's zone and the given calendar and digits, without the zone suffix: the display card's preview. */
export const previewOf = (timeZone: string, value: CalendarPreference) => formatDateTime(new Date().toISOString(), { timeZone, ...value, withZone: false });
