import { useLocation } from 'react-router-dom';
import { CalendarVersionsView } from './calendar-versions-view';
import { CrewsView } from './crews-view';

/**
 * The Calendars and Crews tabs of Shifts & rates (owner 14 Dec 2026: one tab row in the header): the calendar versions,
 * or the crews and their rotations with `?view=crews`.
 */
export function CalendarsView() {
  const crews = new URLSearchParams(useLocation().search).get('view') === 'crews';
  return crews ? <CrewsView /> : <CalendarVersionsView />;
}
