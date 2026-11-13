import { Fragment } from 'react';
import { cn } from '@/lib/utils';
import type { AxisTick } from '../model/timeline-axis';
import { TIMELINE_LOOK } from '../model/timeline-look';

/** A label centred on its tick, except at the scale's ends, where it runs inwards so it is never cut. */
const alignOf = (left: number) => (left < 4 ? '' : left > 96 ? '-translate-x-full' : '-translate-x-1/2');

/**
 * The stop timeline's time axis (page 14 ruling 18): one row under the lanes, tick marks and short labels at the
 * production-day starts; every second label is left out under 640 px. Hidden from screen readers: each bar names its
 * own start.
 */
export function TimelineAxis({ ticks }: { ticks: readonly AxisTick[] }) {
  return (
    <div className={cn('flex gap-2 overflow-hidden', TIMELINE_LOOK.gutterClass)} aria-hidden="true" data-testid="timeline-axis">
      <span className={TIMELINE_LOOK.nameClass} />
      <div className="relative h-6 flex-1 border-t border-chart-axis">
        {ticks.map((tick, i) => (
          <Fragment key={tick.left}>
            <span className="absolute top-0 h-1 w-px bg-chart-axis" style={{ left: `${tick.left}%` }} />
            <span
              className={cn('absolute top-1.5 whitespace-nowrap text-xs text-muted-foreground', alignOf(tick.left), i % 2 === 1 && 'max-sm:hidden')}
              style={{ left: `${tick.left}%` }}
              data-tick-label=""
            >
              {tick.label}
            </span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
