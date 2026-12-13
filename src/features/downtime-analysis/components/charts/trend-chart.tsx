import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { useCalendarPreference } from '@/lib/dates';
import type { ScheduleClass } from '../../model/downtime-filters';
import { formatCount } from '../../model/kpi-display';
import { tooltipValue, trendPoints, type TrendRow } from '../../model/trend-rows';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_PLOT_CLASS, tickInterval } from '@/features/ux-kit/chart-frame';
import { legendText } from '@/features/ux-kit/chart-legend';
import { CHART_TOOLTIP_STYLE, tickFormatterOf, unbreakable } from '@/features/ux-kit/chart-text';
import { plural } from '@/features/ux-kit/format/plural';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { CLASS_COLOURS } from '../../model/class-colours';

export interface TrendChartProps {
  rows: readonly TrendRow[];
  classes: readonly ScheduleClass[];
  unit: 's' | 'count';
  /** the step of the bars (shift, day, week, month): a month axis labels every month */
  grain?: string;
  /** opt-in: a segment opens the stops of its class (the chart's drill) */
  onBar?: (scheduleClass: ScheduleClass) => void;
}

/** A long day axis ticks only its months' first days (owner 13 Dec 2026); others a thinned set by the frame's rule. */
function axisTicks(rows: readonly TrendRow[], grain: string | undefined): { ticks?: string[]; interval: number } {
  const majors = rows.filter((row) => row.major).map((row) => row.label);
  return majors.length > 0 ? { ticks: majors, interval: 0 } : { interval: tickInterval(rows.length, grain) };
}

/**
 * Stacked bars per site-local bucket and schedule class (lazy chunk with Recharts) in the app's 220 px plot frame
 * (owner P01): unplanned in the loss red, planned neutral, external amber, not classified grey. A class without a value
 * in a drawn day, shift, week or month draws no segment and reads "—" in the tooltip, never 0 (page 16 ruling 10). The
 * axis is a time scale: a bucket between two server buckets with no data of its own is an empty slot (UI review 39.5);
 * ticks are thinned by the app's rule, a 1-year window ticks every month by its name — all of the window's months, a
 * month without figures as an empty slot (owner 13 Dec 2026), and a long day axis by its months.
 */
export function TrendChart({ rows, classes, unit, grain, onBar }: TrendChartProps) {
  const data = trendPoints(rows, classes);
  const { digits } = useCalendarPreference();
  const format = (value: unknown) => (unit === 's' ? formatDuration(Number(value), 'long', digits) : formatCount(String(value), digits));
  const names = classes.map((scheduleClass) => labelOf(SCHEDULE_CLASS_LABELS, scheduleClass));
  const caption = `Stacked ${unit === 's' ? 'downtime' : 'stop counts'} for ${plural(rows.filter((row) => !row.gap).length, 'period', 'periods')}, split by schedule class (${names.join(', ')}).`;
  return (
    <ChartFigure caption={caption} chartClassName={CHART_PLOT_CLASS} testId="trend-chart">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }} barCategoryGap="20%">
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} {...axisTicks(rows, grain)} tickFormatter={tickFormatterOf(rows)} />
          <YAxis tickFormatter={(value: unknown) => unbreakable(format(value))} allowDecimals={unit === 's'} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={unit === 's' ? 72 : 40} />
          <Tooltip filterNull={false} formatter={(value: unknown) => tooltipValue(value, format)} {...CHART_TOOLTIP_STYLE} />
          <Legend formatter={legendText} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }} />
          {classes.map((scheduleClass) => (
            <Bar
              key={scheduleClass}
              dataKey={scheduleClass}
              name={labelOf(SCHEDULE_CLASS_LABELS, scheduleClass)}
              stackId="class"
              fill={CLASS_COLOURS[scheduleClass].chart}
              maxBarSize={28}
              cursor={onBar ? 'pointer' : undefined}
              onClick={onBar ? () => onBar(scheduleClass) : undefined}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
