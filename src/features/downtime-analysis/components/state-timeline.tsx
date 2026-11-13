import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { VirtualList } from '@/features/ux-kit/virtual-list';
import { useStopTimeline } from '../hooks/use-stop-timeline';
import type { DowntimeFilters, ScheduleClass } from '../model/downtime-filters';
import { stopTimelineHelp } from '../model/stop-timeline-help';
import { TIMELINE_LOOK } from '../model/timeline-look';
import { ReportCard } from './report-card';
import { TimelineAxis } from './timeline-axis';
import { TimelineIncompleteNote } from './timeline-incomplete-note';
import { TimelineLane } from './timeline-lane';

const LEGEND: readonly ScheduleClass[] = ['unplanned', 'planned', 'external', 'unknown'];
/** Ruling 15: a window without a stop says none was recorded, not that nothing stopped. */
const NO_STOPS = 'No stops recorded in this window.';
/** Eight rows show; the rest scroll inside the card. */
const VISIBLE_ROWS = 8;

/** The class swatches, and "Not drawn yet" while older stops are not loaded (screenshot check F1). */
function ClassLegend({ incomplete }: { incomplete: boolean }) {
  return (
    <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground" aria-label="Legend">
      {LEGEND.map((scheduleClass) => (
        <li key={scheduleClass} className="flex items-center gap-1">
          <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-sm ${TIMELINE_LOOK.fillOf(scheduleClass)}`} />
          {labelOf(SCHEDULE_CLASS_LABELS, scheduleClass)}
        </li>
      ))}
      {incomplete && (
        <li className="flex items-center gap-1">
          <span aria-hidden="true" className="bg-hatch-undrawn inline-block h-3 w-3 rounded-sm" />
          Not drawn yet
        </li>
      )}
    </ul>
  );
}

type Timeline = ReturnType<typeof useStopTimeline>;

/** The incomplete note while older stops are not loaded, the lanes, and the axis under them. */
function TimelineBody({ timeline }: { timeline: Timeline }) {
  const { number } = useNumberFormat();
  const { query, rows, scale, since } = timeline;
  return (
    <>
      {query.hasNextPage && since && (
        <TimelineIncompleteNote count={number(timeline.events.length)} since={since} loading={query.isFetchingNextPage} onMore={() => query.fetchNextPage()} />
      )}
      <div>
        <VirtualList
          items={rows}
          rowHeight={TIMELINE_LOOK.rowHeight}
          height={Math.min(rows.length, VISIBLE_ROWS) * TIMELINE_LOOK.rowHeight + 4}
          getKey={(row) => row.unitId}
          className={TIMELINE_LOOK.gutterClass}
          renderRow={(row) => <TimelineLane row={row} unitName={timeline.unitName(row.unitId)} scale={scale} />}
        />
        <TimelineAxis ticks={timeline.ticks} />
      </div>
    </>
  );
}

/**
 * Stop timeline (lazy chunk; page 14 rulings 2, 4, 5, 15, 17–22): the report card with its heading for screen readers
 * and one help button, the class legend on the head row, then one lane per unit with a stop in unit-name order, the
 * stops placed on the window with a time axis under them. A partial load says so, with "Load more stops", and marks
 * where the drawing stops. Layout only: every duration is the server's.
 */
export function StateTimeline({ filters }: { filters: DowntimeFilters }) {
  const timeline = useStopTimeline(filters);
  return (
    <ReportCard
      title="Stop timeline"
      titleHidden
      testId="state-timeline"
      query={timeline.query}
      response={undefined}
      isEmpty={timeline.rows.length === 0}
      emptyText={NO_STOPS}
      help={stopTimelineHelp({ dayStart: timeline.dayStart })}
      legend={<ClassLegend incomplete={timeline.scale.boundary !== null} />}
    >
      <TimelineBody timeline={timeline} />
    </ReportCard>
  );
}
