import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { BAR_SIZE, paretoNameWidth, paretoPlotHeight } from '@/features/pla-analytics/charts/pareto-layout';
import { ParetoNameTick } from '@/features/pla-analytics/charts/pareto-name-tick';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_TOOLTIP_STYLE, unbreakable } from '@/features/ux-kit/chart-text';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { formatCount } from '../../model/kpi-display';
import { paretoValueName } from '../../model/pareto-tooltip';

/** The largest reasons drawn; the table under the chart lists every reason with its figures. */
export const REASON_BARS = 10;

interface BarPoint {
  /** the reason's name beside its bar (two lines, full name on hover) */
  name: string;
  /** the server figure as a number, for the bar length only (drawing, never printed) */
  size: number;
  group: DowntimeGroupView;
}

export interface ReasonParetoBarsProps {
  /** the server's groups, largest first (server order) */
  groups: readonly DowntimeGroupView[];
  unit: 's' | 'count';
  /** the name beside a bar (no code: one value per label) */
  nameOf: (group: DowntimeGroupView) => string;
  /** the full label in the bar's tooltip ("Name · CODE") */
  labelOf: (group: DowntimeGroupView) => string;
  /** the same as choosing the bar's table row: one level down, or its stops */
  onBar: (group: DowntimeGroupView) => void;
  /** what a bar stands for, in the chart's caption (default reasons; the Assets view: assets) */
  noun?: { one: string; many: string };
}

const REASON_NOUN = { one: 'reason', many: 'reasons' };

/**
 * The reason ranking's chart (owner 13 Dec 2026, as the PLA loss tree): the ten largest reasons as horizontal bars in the
 * loss red, largest on top, in the server's order and figures; 18 px bars on 36 px rows with a wide two-line name column.
 * A zero row is not drawn. The cumulative share is the table's column, not a line here. Causes › Assets draws its ten
 * largest assets with it (owner 14 Dec 2026, `noun`).
 */
export function ReasonParetoBars({ groups, unit, nameOf, labelOf, onBar, noun = REASON_NOUN }: ReasonParetoBarsProps) {
  const { digits } = useNumberFormat();
  const points: BarPoint[] = groups
    .flatMap((group) => (Number(group.value) > 0 ? [{ name: nameOf(group), size: Number(group.value), group }] : []))
    .slice(0, REASON_BARS);
  if (points.length === 0) return null;
  const format = (value: unknown) => (unit === 's' ? formatDuration(Number(value), 'long', digits) : formatCount(String(value), digits));
  const caption = `Bar chart of the ${plural(points.length, `largest ${noun.one}`, `largest ${noun.many}`)} by ${unit === 's' ? 'stop time' : 'stop count'}, largest first; the table lists every ${noun.one} with its figures.`;
  return (
    <ChartFigure caption={caption} chartClassName="w-full" testId="pareto-chart">
      <ResponsiveContainer width="100%" height={paretoPlotHeight(points.length)}>
        <BarChart data={points} layout="vertical" barSize={BAR_SIZE} margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" height={24} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} tickFormatter={(value: unknown) => unbreakable(format(value))} tickCount={5} allowDecimals={unit === 's'} />
          <YAxis type="category" dataKey="name" width={paretoNameWidth(points.map((point) => point.name))} interval={0} tickLine={false} tick={<ParetoNameTick />} />
          <Tooltip
            {...CHART_TOOLTIP_STYLE}
            cursor={{ fill: 'var(--muted)' }}
            labelFormatter={(_label: unknown, payload: ReadonlyArray<{ payload?: BarPoint }>) => (payload[0]?.payload ? labelOf(payload[0].payload.group) : '')}
            formatter={(_value: unknown, _name: string, item: { payload?: BarPoint }) => [item.payload ? format(item.payload.group.value) : '', paretoValueName(unit)]}
          />
          <Bar
            dataKey="size"
            name={paretoValueName(unit)}
            fill="hsl(var(--chart-danger))"
            radius={[0, 3, 3, 0]}
            isAnimationActive={false}
            cursor="pointer"
            onClick={(point: { payload?: BarPoint }) => point.payload && onBar(point.payload.group)}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
