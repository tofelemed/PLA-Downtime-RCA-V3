import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_TOOLTIP_STYLE } from '@/features/ux-kit/chart-text';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { BAR_SIZE, paretoNameWidth, paretoPlotHeight } from '../charts/pareto-layout';
import { ParetoNameTick } from '../charts/pareto-name-tick';
import { valueText } from '../model/display';
import type { ValuationBar } from '../model/valuation-page';

export interface ValueBarsProps {
  /** the drawable rows, largest first (`valuationBars`) */
  bars: readonly ValuationBar[];
  /** what a bar is, for the screen-reader caption: "unit", "component" */
  noun: [one: string, many: string];
}

/**
 * The chart of a valuation card (owner 13 Dec 2026, chart standard): horizontal bars in the loss red, largest on top, the
 * server's US dollar amounts in its tooltip; a bar opens the same records as its table row, which stays the keyboard path.
 */
export function ValueBars({ bars, noun }: ValueBarsProps) {
  const navigate = useNavigate();
  const { axis, digits } = useNumberFormat();
  const caption = `Bar chart of the loss value of the ${plural(bars.length, noun[0], noun[1])}, largest first, in ${REPORTING_CURRENCY}; the table lists every row with its figure.`;
  return (
    <ChartFigure caption={caption} chartClassName="w-full" testId="valuation-chart">
      <ResponsiveContainer width="100%" height={paretoPlotHeight(bars.length)}>
        <BarChart data={[...bars]} layout="vertical" barSize={BAR_SIZE} margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" height={24} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} tickFormatter={axis} tickCount={6} />
          <YAxis type="category" dataKey="name" width={paretoNameWidth(bars.map((point) => point.name))} interval={0} tickLine={false} tick={<ParetoNameTick />} />
          <Tooltip {...CHART_TOOLTIP_STYLE} cursor={{ fill: 'var(--muted)' }} formatter={(_value: unknown, _name: string, item: { payload?: ValuationBar }) => (item.payload?.row.value ? valueText(item.payload.row.value, digits) : '')} />
          <Bar
            dataKey="size"
            name="Loss value"
            fill="hsl(var(--chart-danger))"
            radius={[0, 3, 3, 0]}
            isAnimationActive={false}
            cursor="pointer"
            onClick={(point: { payload?: ValuationBar }) => {
              const to = point.payload?.row.to;
              if (to) navigate(to);
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
