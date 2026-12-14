import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RcaCauseReportItemView, RcaCauseReportSort } from '@/api/v2/types/rca-cause-report';
import { BAR_SIZE, paretoNameWidth, paretoPlotHeight } from '@/features/pla-analytics/charts/pareto-layout';
import { ParetoNameTick } from '@/features/pla-analytics/charts/pareto-name-tick';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_TOOLTIP_STYLE, unbreakable } from '@/features/ux-kit/chart-text';
import { formatCurrencyAmount, REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { barFigureOf, causeText } from './cause-report-model';

/** The largest causes drawn (as Downtime › Causes & Pareto); the table under the bars lists every ranked cause. */
export const CAUSE_BARS = 10;

interface BarPoint {
  /** the cause's name beside its bar (no code: one value per label; the code is in the tooltip) */
  name: string;
  /** the server figure as a number, for the bar length only (drawing, never printed) */
  size: number;
  /** the server figure as sent, for the tooltip */
  figure: string;
  item: RcaCauseReportItemView;
}

export interface CauseReportBarsProps {
  /** the server's ranked causes, in the server's order */
  items: readonly RcaCauseReportItemView[];
  /** the chosen ranking: the bars draw its figure */
  sort: RcaCauseReportSort;
  /** the same as choosing the bar's table row: the investigations naming the code */
  onBar: (item: RcaCauseReportItemView) => void;
}

/** The server's points in its order, the first ten with a figure above zero (a cause without one is not drawn). */
function pointsOf(items: readonly RcaCauseReportItemView[], sort: RcaCauseReportSort): BarPoint[] {
  return items
    .flatMap((item) => {
      const figure = barFigureOf(item, sort);
      return figure !== null && Number(figure) > 0 ? [{ name: item.name, size: Number(figure), figure, item }] : [];
    })
    .slice(0, CAUSE_BARS);
}

/**
 * The top causes as horizontal bars above the table (owner 15 Dec 2026, as Bad actors; pattern: Downtime › Causes &
 * Pareto): the chosen ranking's server figure — investigations, or approved loss in US dollars — in the loss red, largest
 * on top in the server's order; a bar opens what its row opens. Nothing is drawn when no cause has a figure.
 */
export function CauseReportBars({ items, sort, onBar }: CauseReportBarsProps) {
  const { number, digits } = useNumberFormat();
  const points = pointsOf(items, sort);
  if (points.length === 0) return null;
  const byLoss = sort === 'approvedLoss';
  const valueName = byLoss ? `Approved loss (${REPORTING_CURRENCY})` : 'Investigations';
  const format = (value: unknown) => (byLoss ? formatCurrencyAmount(String(value), REPORTING_CURRENCY, digits) : number(Number(value)));
  const caption = `Bar chart of the ${plural(points.length, 'largest cause', 'largest causes')} by ${byLoss ? 'approved loss' : 'investigations'}, largest first; the table lists every ranked cause with its figures.`;
  return (
    <ChartFigure caption={caption} chartClassName="w-full" testId="cause-report-bars">
      <ResponsiveContainer width="100%" height={paretoPlotHeight(points.length)}>
        <BarChart data={points} layout="vertical" barSize={BAR_SIZE} margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" height={24} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} tickFormatter={(value: unknown) => unbreakable(format(value))} tickCount={5} allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={paretoNameWidth(points.map((point) => point.name))} interval={0} tickLine={false} tick={<ParetoNameTick />} />
          <Tooltip
            {...CHART_TOOLTIP_STYLE}
            cursor={{ fill: 'var(--muted)' }}
            labelFormatter={(_label: unknown, payload: ReadonlyArray<{ payload?: BarPoint }>) => (payload[0]?.payload ? causeText(payload[0].payload.item) : '')}
            formatter={(_value: unknown, _name: string, entry: { payload?: BarPoint }) => [entry.payload ? format(entry.payload.figure) : '', valueName]}
          />
          <Bar
            dataKey="size"
            name={valueName}
            fill="hsl(var(--chart-danger))"
            radius={[0, 3, 3, 0]}
            isAnimationActive={false}
            cursor="pointer"
            onClick={(point: { payload?: BarPoint }) => point.payload && onBar(point.payload.item)}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
