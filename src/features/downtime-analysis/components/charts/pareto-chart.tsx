import { Bar, CartesianGrid, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { localizeNumber, useCalendarPreference } from '@/lib/dates';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { formatCount } from '../../model/kpi-display';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { plural } from '@/features/ux-kit/format/plural';
import { CHART_SERIES } from '@/features/ux-kit/chart-series';
import { CHART_TOOLTIP_STYLE, slantedAxisRoom, unbreakable } from '@/features/ux-kit/chart-text';
import { CUMULATIVE_SHARE_NAME, PARETO_TOOLTIP_SEPARATOR, paretoTooltipEntry, paretoValueName } from '../../model/pareto-tooltip';
import { paretoAxisLabel } from '../../model/reason-drill';

export interface ParetoChartProps {
  groups: readonly DowntimeGroupView[];
  unit: 's' | 'count';
  labelOf: (group: DowntimeGroupView) => string;
  onBar: (group: DowntimeGroupView) => void;
}

const MIN_AXIS_HEIGHT = 72;

interface Point {
  group: DowntimeGroupView;
  name: string;
  value: number;
  /** the server's cumulative share, scaled to the 0–100 axis for drawing */
  cumulative: number | null;
}

/**
 * Pareto of the server groups (lazy chunk with Recharts): bars = the server value, line = the server's
 * cumulative share. Numbers are only scaled for drawing; labels use the shared formatters. The tooltip names its
 * figures in words (page 15 F1); below 640 px the bars carry no value labels — the stacked table under the chart
 * holds every figure (F2). Bars in chart series 1, never a status colour; the slanted axis gets the room its ticks need,
 * so no tick is clipped (UI review 39.5).
 */
export function ParetoChart({ groups, unit, labelOf, onBar }: ParetoChartProps) {
  const points: Point[] = groups.map((group) => ({
    group,
    name: labelOf(group),
    value: Number(group.value),
    cumulative: group.cumulativeShare === null ? null : Number(group.cumulativeShare) * 100,
  }));
  const { digits } = useCalendarPreference();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const valueAxisWidth = unit === 's' ? 80 : 48;
  const room = slantedAxisRoom(points.map((point) => paretoAxisLabel(point.name)), valueAxisWidth, MIN_AXIS_HEIGHT);
  const format = (value: unknown) => (unit === 's' ? formatDuration(Number(value), 'long', digits) : formatCount(String(value), digits));
  const top = points[0];
  const caption = top
    ? `Pareto of ${plural(points.length, 'group', 'groups')} by ${unit === 's' ? 'downtime' : 'stop count'}, largest first; the largest is ${top.name} (${format(top.value)}).`
    : 'Pareto with no groups.';
  return (
    <ChartFigure caption={caption} chartClassName="h-72 w-full" testId="pareto-chart">
      <ResponsiveContainer>
        <ComposedChart data={points} margin={{ top: 16, right: 16, bottom: 16, left: room.left }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-35} textAnchor="end" height={room.height} tickMargin={4} tickFormatter={paretoAxisLabel} />
          <YAxis yAxisId="value" tickFormatter={(value: unknown) => unbreakable(format(value))} allowDecimals={unit === 's'} tick={{ fontSize: 11 }} width={valueAxisWidth} />
          <YAxis yAxisId="share" orientation="right" domain={[0, 100]} tickFormatter={(v: number) => localizeNumber(`${v} %`, digits)} tick={{ fontSize: 11 }} />
          <Tooltip
            {...CHART_TOOLTIP_STYLE}
            separator={PARETO_TOOLTIP_SEPARATOR}
            formatter={(_value: unknown, _name: string, item: { dataKey?: unknown; payload?: Point }) => paretoTooltipEntry(item.dataKey, item.payload, unit, digits)}
          />
          <Bar yAxisId="value" dataKey="value" name={paretoValueName(unit)} fill={CHART_SERIES[1]} onClick={(point: { payload?: Point }) => point.payload && onBar(point.payload.group)} cursor="pointer">
            {wide && <LabelList dataKey="value" position="top" formatter={format} fontSize={11} />}
          </Bar>
          <Line yAxisId="share" dataKey="cumulative" name={CUMULATIVE_SHARE_NAME} stroke="var(--heading)" dot />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
