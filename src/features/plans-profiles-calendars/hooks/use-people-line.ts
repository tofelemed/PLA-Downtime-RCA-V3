import { useUserNames } from '@/features/ux-kit/labels';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDateTime } from '@/lib/dates/short-date';

/** Who drafted and approved a version, and when (X-4). */
export interface PeopleOfVersion {
  createdBy?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
}

/** No-break spaces inside the date and time, so a narrow line never breaks inside them (UI review 53.5). */
const unbroken = (text: string) => text.replace(/ /g, '\u00a0');

/**
 * "Drafted by Bahram · Approved by Reza · 18 Oct 2026 15:59" (X-4, Ask 53.1): only the parts the version has; the date
 * and time stay whole (UI review 53.5).
 */
export function usePeopleLine(version: PeopleOfVersion, timezone: string): string {
  const pref = useCalendarPreference();
  const users = useUserNames([version.createdBy, version.approvedBy].filter((id): id is string => Boolean(id)));
  const parts = [
    version.createdBy ? `Drafted by ${users.nameOf(version.createdBy)}` : null,
    version.approvedBy ? `Approved by ${users.nameOf(version.approvedBy)}` : null,
    version.approvedAt ? unbroken(formatShortDateTime(version.approvedAt, { ...pref, timeZone: timezone }, true)) : null,
  ];
  return parts.filter(Boolean).join(' · ');
}
