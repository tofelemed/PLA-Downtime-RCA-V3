import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_SERIES } from '@/features/ux-kit/chart-series';
import { CHART_TOOLTIP_STYLE, slantedAxisRoom, tickFormatterOf, unbreakable } from '@/features/ux-kit/chart-text';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { localizeNumber, useCalendarPreference } from '@/lib/dates';

export interface ParetoBar {
  /** the reason's full name: the tooltip, and the line under the chart */
  name: string;
  /** the axis tick: the reason's code (UI review 39.5) */
  tick: string;
  /** seconds, as the server states them */
  value: string;
  /** the server's cumulative share, 0..1 */
  cumulativeShare: string | null;
}

interface TooltipItem {
  payload?: { cumulativeShare: string | null };
}

const TIME_AXIS_WIDTH = 80;
const MIN_AXIS_HEIGHT = 64;

/**
 * Bars = the server's downtime per reason in chart series 1; line = the server's cumulative share (scaled to 0–100 for
 * drawing only). Each tick is the reason's code, and the axis gets the room its slanted ticks need, so none is clipped.
 */
export function DowntimeParetoBars({ rows }: { rows: readonly ParetoBar[] }) {
  const { digits } = useCalendarPreference();
  const points = rows.map((row) => ({ ...row, seconds: Number(row.value), cumulative: row.cumulativeShare === null ? null : Number(row.cumulativeShare) * 100 }));
  const seconds = (value: unknown) => formatDuration(Number(value), 'long', digits);
  const room = slantedAxisRoom(rows.map((row) => row.tick), TIME_AXIS_WIDTH, MIN_AXIS_HEIGHT);
  const top = points[0];
  const caption = top ? `Pareto of the ${rows.length} largest unplanned stop reasons by downtime; the largest is ${top.name} (${seconds(top.seconds)}).` : 'Pareto with no reasons.';
  return (
    <ChartFigure caption={caption} chartClassName="h-64 w-full" testId="downtime-pareto-chart">
      <ResponsiveContainer>
        <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 16, left: room.left }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11 }}
            interval={0}
            angle={-35}
            textAnchor="end"
            height={room.height}
            tickMargin={4}
            tickFormatter={tickFormatterOf(rows.map((row) => ({ label: row.name, tick: row.tick })))}
          />
          <YAxis yAxisId="time" tick={{ fontSize: 11 }} width={TIME_AXIS_WIDTH} tickFormatter={(value: unknown) => unbreakable(seconds(value))} />
          <YAxis yAxisId="share" orientation="right" domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v: number) => localizeNumber(`${v} %`, digits)} />
          <Tooltip {...CHART_TOOLTIP_STYLE} formatter={(value: unknown, name: string, item: TooltipItem) => (name === 'Cumulative share' ? formatRatio(item.payload?.cumulativeShare, 1, digits) : seconds(value))} />
          <Bar yAxisId="time" dataKey="seconds" name="Unplanned downtime" fill={CHART_SERIES[1]} isAnimationActive={false} />
          <Line yAxisId="share" dataKey="cumulative" name="Cumulative share" stroke="var(--heading)" dot isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
