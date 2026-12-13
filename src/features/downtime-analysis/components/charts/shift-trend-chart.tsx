import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { SeriesRowModel } from '@/features/pla-analytics/model/series';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_PLOT_CLASS, tickInterval } from '@/features/ux-kit/chart-frame';
import { legendText } from '@/features/ux-kit/chart-legend';
import { CHART_TOOLTIP_STYLE, tickFormatterOf, unbreakable } from '@/features/ux-kit/chart-text';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { plural } from '@/features/ux-kit/format/plural';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { useCalendarPreference } from '@/lib/dates';
import type { ScheduleClass } from '../../model/downtime-filters';
import { formatCount } from '../../model/kpi-display';
import type { ShiftLine } from '../../model/shift-trend';
import { tooltipValue } from '../../model/trend-rows';

export interface ShiftTrendChartProps {
  rows: readonly SeriesRowModel[];
  lines: readonly ShiftLine[];
  scheduleClass: ScheduleClass;
  unit: 's' | 'count';
}

/** Shift lines in the chart series palette (shifts are categories, not states); the loss red stays the unplanned class's. */
const COLOURS = ['hsl(var(--chart-1))', 'hsl(var(--chart-3))', 'hsl(var(--chart-5))', 'hsl(var(--chart-6))'];
/** Points are marked while a line has few enough to read them (a month of days). */
const MAX_DOTS = 31;

/** The server's decimal string as a number for drawing, or null (a gap) where it sent none. */
const numberOrNull = (value: string | null | undefined) => (value === null || value === undefined ? null : Number(value));

/** A long day axis shows only its months' first days; others a thinned set by the frame's rule. */
function axisTicks(rows: readonly SeriesRowModel[]): { ticks?: string[]; interval: number } {
  const majors = rows.filter((row) => row.major).map((row) => row.label);
  return majors.length > 0 ? { ticks: majors, interval: 0 } : { interval: tickInterval(rows.length) };
}

/**
 * One schedule class by shift (lazy chunk with Recharts; owner 13 Dec 2026, the PLA by-shift ruling): one line per shift
 * on a production-day axis in the app's 220 px plot frame. A day without a shift row breaks the line and reads "—" in
 * the tooltip, never 0 (Traverse §13.11). Each point is the server's value, converted for drawing only.
 */
export function ShiftTrendChart({ rows, lines, scheduleClass, unit }: ShiftTrendChartProps) {
  const { digits } = useCalendarPreference();
  const format = (value: unknown) => (unit === 's' ? formatDuration(Number(value), 'long', digits) : formatCount(String(value), digits));
  const points = rows.map((row) => ({ label: row.label, ...Object.fromEntries(lines.map((line) => [line.key, numberOrNull(row.values[line.key])])) }));
  const days = rows.filter((row) => !row.gap).length;
  const caption = `${labelOf(SCHEDULE_CLASS_LABELS, scheduleClass)} ${unit === 's' ? 'stop time' : 'stops'} by shift over ${plural(days, 'day', 'days')}, one line per shift (${lines.map((line) => line.label).join(', ')}).`;
  return (
    <ChartFigure caption={caption} chartClassName={CHART_PLOT_CLASS} testId="shift-trend-chart">
      <ResponsiveContainer>
        <LineChart data={points} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} {...axisTicks(rows)} tickFormatter={tickFormatterOf(rows)} />
          <YAxis tickFormatter={(value: unknown) => unbreakable(format(value))} allowDecimals={unit === 's'} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={unit === 's' ? 72 : 40} />
          <Tooltip filterNull={false} formatter={(value: unknown) => tooltipValue(value, format)} {...CHART_TOOLTIP_STYLE} />
          <Legend formatter={legendText} iconSize={10} wrapperStyle={{ fontSize: 12 }} />
          {lines.map((line, index) => (
            <Line key={line.key} dataKey={line.key} name={line.label} stroke={COLOURS[index % COLOURS.length]} strokeWidth={2} dot={days <= MAX_DOTS} connectNulls={false} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
