import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { BadActorItemView, BadActorReportView } from '@/api/v2/types/bad-actors';
import { BAR_SIZE, paretoNameWidth, paretoPlotHeight } from '@/features/pla-analytics/charts/pareto-layout';
import { ParetoNameTick } from '@/features/pla-analytics/charts/pareto-name-tick';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_TOOLTIP_STYLE, unbreakable } from '@/features/ux-kit/chart-text';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { badActorEventsHref, barName, RANK_LABELS, rankFigure, rankFigureText } from './bad-actor-model';
import { useFailureModeName } from './use-failure-mode-name';

interface BarPoint {
  /** the row's key: one band per row, even when two rows read the same name */
  key: string;
  /** the asset (and failure mode) beside its bar */
  name: string;
  /** the server figure of the ranking as a number, for the bar length only (drawing, never printed) */
  size: number;
  item: BadActorItemView;
}

interface TickProps {
  x?: number;
  y?: number;
  payload?: { value?: unknown };
}

/** The ranking's column heading with its unit or currency, as the table heads it: the tooltip's value name. */
function rankHeading(report: BadActorReportView): string {
  const unit = report.rankBy === 'quantity' ? report.uom : report.rankBy === 'value' ? report.currency : null;
  return unit ? `${RANK_LABELS[report.rankBy]} (${unit})` : RANK_LABELS[report.rankBy];
}

/**
 * The top-N bars above the table (owner 15 Dec 2026, as Causes & Pareto): the rows the server returned for the chosen
 * ranking as horizontal bars in the loss red, in the server's order and figures (nothing summed or shared); a bar does
 * what its row does, opening the asset's unplanned stops of the review window. Not drawn when no row has a figure.
 */
export function BadActorBars({ report }: { report: BadActorReportView }) {
  const format = useNumberFormat();
  const navigate = useNavigate();
  const byMode = report.groupBy === 'failure_mode';
  const modeName = useFailureModeName(byMode);
  const points: BarPoint[] = report.items.map((item) => ({ key: item.key, name: barName(item, byMode && item.failureMode ? modeName(item.failureMode) : null), size: rankFigure(item, report.rankBy), item }));
  if (!points.some((point) => point.size > 0)) return null;
  const names = new Map(points.map((point) => [point.key, point.name]));
  const heading = rankHeading(report);
  const noun = byMode ? 'asset failure modes' : 'assets';
  const caption = `Bar chart of the ${plural(points.length, 'row', 'rows')} of the table by ${RANK_LABELS[report.rankBy].toLowerCase()}, in the table's order; the table lists the ${noun} with every figure.`;
  return (
    <ChartFigure caption={caption} chartClassName="w-full" testId="bad-actor-chart">
      <ResponsiveContainer width="100%" height={paretoPlotHeight(points.length)}>
        <BarChart data={points} layout="vertical" barSize={BAR_SIZE} margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" height={24} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} tickFormatter={(value: unknown) => unbreakable(format.axis(Number(value)))} tickCount={5} allowDecimals={report.rankBy !== 'stops'} />
          <YAxis
            type="category"
            dataKey="key"
            width={paretoNameWidth(points.map((point) => point.name))}
            interval={0}
            tickLine={false}
            tick={({ payload, ...tick }: TickProps) => <ParetoNameTick {...tick} payload={{ value: names.get(String(payload?.value)) ?? '' }} />}
          />
          <Tooltip
            {...CHART_TOOLTIP_STYLE}
            cursor={{ fill: 'var(--muted)' }}
            labelFormatter={(_label: unknown, payload: ReadonlyArray<{ payload?: BarPoint }>) => payload[0]?.payload?.name ?? ''}
            formatter={(_value: unknown, _name: string, entry: { payload?: BarPoint }) => [entry.payload ? rankFigureText(entry.payload.item, report.rankBy, format) : '', heading]}
          />
          <Bar
            dataKey="size"
            name={heading}
            fill="hsl(var(--chart-danger))"
            radius={[0, 3, 3, 0]}
            isAnimationActive={false}
            cursor="pointer"
            onClick={(point: { payload?: BarPoint }) => point.payload && navigate(badActorEventsHref(point.payload.item, report))}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
