import { useLocation } from 'react-router-dom';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { viewHref, type ViewMode } from '@/features/pla-analytics/model/view-modes';
import { PageFootStrip } from '@/features/ux-kit/band';
import { CalendarVersionsView } from './calendar-versions-view';
import { CrewsView } from './crews-view';

const VIEWS: readonly ViewMode[] = [
  { value: 'versions', label: 'Calendar versions' },
  { value: 'crews', label: 'Crews' },
];
const PARAM = 'view';

/**
 * Calendars & crews (page 52 ruling 2): two views in work order, "Calendar versions" (default) and "Crews"
 * (`?view=crews`), each with its own band and card; the foot strip on the first view hands on to Crews.
 */
export function CalendarsView() {
  const location = useLocation();
  const crews = new URLSearchParams(location.search).get(PARAM) === 'crews';
  return (
    <div className="space-y-6">
      <ViewRow param={PARAM} options={VIEWS} label="Views" />
      {crews ? <CrewsView /> : <CalendarVersionsView />}
      {!crews && <PageFootStrip next={{ to: viewHref(location, { param: PARAM, options: VIEWS }, 'crews'), label: 'Crews' }} testId="calendars-foot" />}
    </div>
  );
}
