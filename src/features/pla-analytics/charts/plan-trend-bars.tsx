import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { legendText } from '@/features/ux-kit/chart-legend';
import { tickFormatterOf } from '@/features/ux-kit/chart-text';
import { CHART_PLOT_CLASS, tickInterval } from '@/features/ux-kit/chart-frame';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface PlanBar {
  label: string;
  /** the axis tick (the short date, without the year inside one year); the tooltip keeps the label */
  tick?: string;
  /** a step the server sent no bucket for: no bar, never a zero one */
  gap?: boolean;
  actual: string | null;
  explained: string | null;
  unexplained: string | null;
}

export const PLAN_BAR_SERIES = [
  { key: 'actual', label: 'Actual', colour: 'hsl(var(--chart-8))' },
  { key: 'explained', label: 'Explained by causes', colour: 'hsl(var(--chart-2))' },
  { key: 'unexplained', label: 'Not explained by a cause', colour: 'hsl(var(--chart-danger))' },
] as const;

const TOOLTIP_STYLE = {
  contentStyle: { backgroundColor: 'var(--popover)', borderColor: 'var(--border)', color: 'var(--popover-foreground)' },
  labelStyle: { color: 'var(--popover-foreground)' },
  itemStyle: { color: 'var(--popover-foreground)' },
} as const;

const toNumber = (value: string | null) => (value === null ? null : Number(value));

/** Per bucket one stacked bar: actual, explained by causes and not explained by a cause as the server states them (drawn, never summed here; page 39 Ask 1). */
export function PlanTrendBars({ rows, uom, grain }: { rows: readonly PlanBar[]; uom: string; grain?: string }) {
  const { axis, number } = useNumberFormat();
  const points = rows.map((row) => ({ label: row.label, actual: toNumber(row.actual), explained: toNumber(row.explained), unexplained: toNumber(row.unexplained) }));
  const drawn = plural(rows.filter((row) => !row.gap).length, 'period', 'periods');
  return (
    <ChartFigure caption={`Stacked bar chart in ${uom} of actual output, loss explained by causes and loss not explained by a cause over ${drawn}.`} chartClassName={CHART_PLOT_CLASS} testId="plan-trend-chart">
      <ResponsiveContainer>
        <BarChart data={points} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} interval={tickInterval(rows.length, grain)} tickFormatter={tickFormatterOf(rows)} />
          <YAxis tick={{ fontSize: 12 }} tickFormatter={axis} />
          <Tooltip {...TOOLTIP_STYLE} formatter={(value: unknown) => (typeof value === 'number' ? `${number(value, 2)} ${uom}` : String(value))} />
          <Legend formatter={legendText} wrapperStyle={{ fontSize: 12 }} />
          {PLAN_BAR_SERIES.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} stackId="plan" fill={s.colour} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
