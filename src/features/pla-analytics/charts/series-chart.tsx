import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { legendText } from '@/features/ux-kit/chart-legend';
import { CHART_TOOLTIP_STYLE, tickFormatterOf } from '@/features/ux-kit/chart-text';
import { CHART_PLOT_CLASS, tickInterval } from '@/features/ux-kit/chart-frame';
import { plural } from '@/features/ux-kit/format/plural';
import { SeriesValuesTable } from './series-values-table';

export interface SeriesRow {
  label: string;
  /** the axis tick (the short date, without the year inside one year); the tooltip and the values table keep the label */
  tick?: string;
  /** a step between two server rows with no row of its own (time scale): drawn as a gap, left out of the values table */
  gap?: boolean;
  /** a labelled tick of a long axis (a month's first day): when any row has one, only those ticks are drawn */
  major?: boolean;
  /** server decimal strings per series (null = not available, drawn as a gap) */
  values: Record<string, string | null>;
}

export interface SeriesChartProps {
  rows: readonly SeriesRow[];
  /** `colour` (a theme-token colour) overrides the palette position */
  series: ReadonlyArray<{ key: string; label: string; colour?: string }>;
  kind: 'line' | 'bar';
  /** values are ratios 0..1 shown as percentages on the axis */
  ratio?: boolean;
  /** offer the drawn values as a table ("View values") under the chart */
  valuesTable?: boolean;
  /** the chart's own legend (default on); off when the caller draws its own */
  legend?: boolean;
  /** the values table's first heading, e.g. the grain "Day" (default "Bucket") */
  labelHeader?: string;
  /** under the drawing, before "View values": e.g. the row of links to what is behind each series */
  below?: ReactNode;
}

const COLOURS = ['hsl(var(--chart-1))', 'hsl(var(--chart-5))', 'hsl(var(--chart-3))', 'hsl(var(--chart-2))'];

/** Points are marked while a line has few enough to read them (a month of days); longer lines are drawn plain. */
const MAX_DOTS = 31;

/**
 * The x axis' ticks (owner P01 chart frame; owner 13 Dec 2026): a long day axis shows only its months' first days, others
 * a thinned set by the frame's rule, so labels never crowd.
 */
function axisTicks(rows: readonly SeriesRow[]): { ticks?: string[]; interval: number } {
  const majors = rows.filter((row) => row.major).map((row) => row.label);
  return majors.length > 0 ? { ticks: majors, interval: 0 } : { interval: tickInterval(rows.length) };
}

/**
 * Time series of server values (lazy chunk, plan 3.6): each point is a server figure converted to a number
 * for drawing only; nothing is summed or averaged here.
 */
export function SeriesChart({ rows, series, kind, ratio, valuesTable = false, legend = true, labelHeader, below }: SeriesChartProps) {
  const points = rows.map((row) => ({
    label: row.label,
    ...Object.fromEntries(series.map((s) => [s.key, row.values[s.key] === null || row.values[s.key] === undefined ? null : Number(row.values[s.key])])),
  }));
  const { axis: tick, number, percent } = useNumberFormat();
  // ticks and tooltips in the plant's digits; ratios as percentages (drawing only, nothing derived)
  const axis = (value: number) => (ratio ? percent(value * 100) : tick(value));
  const Chart = kind === 'line' ? LineChart : BarChart;
  const serverRows = rows.filter((row) => !row.gap);
  const caption = `${kind === 'line' ? 'Line' : 'Bar'} chart of ${series.map((s) => s.label).join(', ')} over ${plural(serverRows.length, 'period', 'periods')}.`;
  return (
    <ChartFigure
      caption={caption}
      chartClassName={CHART_PLOT_CLASS}
      testId="series-chart"
      tableLabel="View values"
      below={below}
      table={valuesTable ? <SeriesValuesTable rows={serverRows} series={series} ratio={ratio} labelHeader={labelHeader} caption={`Values of the ${series.map((s) => s.label).join(', ')} chart`} /> : undefined}
    >
      <ResponsiveContainer>
        <Chart data={points} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} {...axisTicks(rows)} tickFormatter={tickFormatterOf(rows)} />
          <YAxis tick={{ fontSize: 12 }} tickFormatter={axis} />
          <Tooltip {...CHART_TOOLTIP_STYLE} formatter={(value: unknown) => (typeof value === 'number' ? (ratio ? percent(value * 100, 1) : number(value, 2)) : String(value))} />
          {legend && <Legend formatter={legendText} wrapperStyle={{ fontSize: 12 }} />}
          {series.map((s, index) =>
            kind === 'line' ? (
              <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.colour ?? COLOURS[index % COLOURS.length]} strokeWidth={2} dot={serverRows.length <= MAX_DOTS} connectNulls={false} isAnimationActive={false} />
            ) : (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.colour ?? COLOURS[index % COLOURS.length]} isAnimationActive={false} />
            ),
          )}
        </Chart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
