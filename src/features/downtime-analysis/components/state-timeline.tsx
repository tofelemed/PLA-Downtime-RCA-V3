import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { VirtualList } from '@/features/ux-kit/virtual-list';
import { StatusIcon } from '@/lib/icons';
import { useStopTimeline } from '../hooks/use-stop-timeline';
import type { DowntimeFilters, ScheduleClass } from '../model/downtime-filters';
import { TIMELINE_LOOK } from '../model/timeline-look';
import { ReportCard } from './report-card';
import { TimelineAxis } from './timeline-axis';
import { TimelineLane } from './timeline-lane';

const LEGEND: readonly ScheduleClass[] = ['unplanned', 'planned', 'external', 'unknown'];
/** Ruling 15: a window without a stop says none was recorded, not that nothing stopped. */
const NO_STOPS = 'No stops recorded in this window.';
/** Ten rows show; the rest scroll inside the card. */
const VISIBLE_ROWS = 10;
const LOADING_REASON = 'Loading the next stops.';

const SWATCH = 'inline-block h-2.5 w-2.5 rounded-sm';

/** The class swatches under the axis (the chart legends' place), "Ongoing" outlined, and "Not drawn yet" while older stops are not loaded. */
function ClassLegend({ incomplete }: { incomplete: boolean }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground" aria-label="Legend" data-testid="timeline-legend">
      {LEGEND.map((scheduleClass) => (
        <li key={scheduleClass} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`${SWATCH} ${TIMELINE_LOOK.fillOf(scheduleClass)}`} />
          {labelOf(SCHEDULE_CLASS_LABELS, scheduleClass)}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className={`${SWATCH} ${TIMELINE_LOOK.ongoingClass}`} />
        Ongoing
      </li>
      {incomplete && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`bg-hatch-undrawn ${SWATCH}`} />
          Not drawn yet
        </li>
      )}
    </ul>
  );
}

type Timeline = ReturnType<typeof useStopTimeline>;

/** The lanes, the axis under them, then the legend. */
function TimelineBody({ timeline }: { timeline: Timeline }) {
  const { rows, scale } = timeline;
  return (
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
      <ClassLegend incomplete={scale.boundary !== null} />
    </div>
  );
}

/** "Load more stops" in the card head while older stops are not loaded; disabled with its reason on hover while they load. */
function LoadMoreButton({ timeline }: { timeline: Timeline }) {
  const reasonId = useId();
  const { query } = timeline;
  const loading = query.isFetchingNextPage;
  return (
    <>
      <Button size="sm" variant="secondary" disabled={loading} aria-describedby={loading ? reasonId : undefined} onClick={() => void query.fetchNextPage()} data-testid="timeline-load-more">
        {loading && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        Load more stops
      </Button>
      <DisabledReason id={reasonId} reason={loading ? LOADING_REASON : null} />
    </>
  );
}

/** Page 14 ruling 17 as a line of the card's "!": while older stops are not loaded the drawing is partial, from when. */
function useIncompleteNotice(timeline: Timeline): string[] {
  const { number } = useNumberFormat();
  if (!timeline.query.hasNextPage || !timeline.since) return [];
  return [`Timeline is incomplete: the ${number(timeline.events.length)} newest stops are drawn; stops that started before ${timeline.since} are not drawn yet.`];
}

export interface StateTimelineProps {
  filters: DowntimeFilters;
  /** the page's notices (a choice carried from another page), with the card's own behind its one "!" */
  notices?: readonly string[];
}

/**
 * Stop timeline (lazy chunk; page 14, owner 13 Dec 2026): one slim card head — the heading for screen readers (the views
 * row names it), "Load more stops" while older stops are not loaded, and the one "!" (a partial drawing, a choice
 * carried from another page); no "?" (no formula). Then one labelled lane per unit with a stop, in unit-name order, the
 * stops placed on the window in their class colours, the time axis and the legend. Layout only: every duration is the
 * server's.
 */
export function StateTimeline({ filters, notices = [] }: StateTimelineProps) {
  const timeline = useStopTimeline(filters);
  const incomplete = useIncompleteNotice(timeline);
  return (
    <ReportCard
      title="Stop timeline"
      titleHidden
      splitHead
      testId="state-timeline"
      query={timeline.query}
      response={undefined}
      isEmpty={timeline.rows.length === 0}
      emptyText={NO_STOPS}
      notices={[...notices, ...incomplete]}
      actions={timeline.query.hasNextPage ? <LoadMoreButton timeline={timeline} /> : undefined}
    >
      <TimelineBody timeline={timeline} />
    </ReportCard>
  );
}
