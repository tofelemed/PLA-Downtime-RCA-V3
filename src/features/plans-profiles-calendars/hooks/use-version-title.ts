import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { useDocumentTitle } from '@/features/ux-kit/page-layout';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { sharedCalendarName } from '../model/calendar-words';
import type { PlanningRefs } from './use-planning-refs';

/** The tab title of a stored version: "HDPE Extruder 1 · calendar version 2" (page 52 ruling 14). */
export function useVersionTitle(version: CalendarVersionView | undefined, refs: PlanningRefs): void {
  const shared = sharedCalendarName(useShowsSites());
  const scope = version?.unitId ? refs.unitName(version.unitId) : shared;
  useDocumentTitle(version ? `${scope} · calendar version ${version.version}` : 'Configuration · Calendar version');
}
