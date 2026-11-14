import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { withReturnTo } from '@/features/ux-kit/page-layout/return-to';

/**
 * Where a stored calendar version opens: a draft the user may edit on `/planning/calendars/:id/edit`,
 * anything else (published, or a reader without calendar rights) on the read-only `/planning/calendars/:id`.
 */
export function calendarVersionPath(version: Pick<CalendarVersionView, 'id' | 'state'>, canWriteCalendars: boolean): string {
  const editable = version.state === 'draft' && canWriteCalendars;
  return `/planning/calendars/${version.id}${editable ? '/edit' : ''}`;
}

/** The calendars list (Setup › Calendars & crews). */
export const CALENDARS_LIST = '/setup/calendars';

/** A sub-page address that keeps the list address along (`?back=`), unless it is the bare list. */
export const keepingBack = (path: string, back: string) => (back === CALENDARS_LIST ? path : withReturnTo(path, back));
