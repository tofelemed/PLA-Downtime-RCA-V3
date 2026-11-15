import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { legendText } from '@/features/ux-kit/chart-legend';
import { CHART_SERIES } from '@/features/ux-kit/chart-series';
import { tickFormatterOf } from '@/features/ux-kit/chart-text';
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

/** Chart series tokens (UI review 39.5): actual the neutral slate as before, the two loss parts the best-separated pair beside it. */
export const PLAN_BAR_SERIES = [
  { key: 'actual', label: 'Actual', colour: CHART_SERIES[5] },
  { key: 'explained', label: 'Explained by causes', colour: CHART_SERIES[3] },
  { key: 'unexplained', label: 'Not explained by a cause', colour: CHART_SERIES[6] },
] as const;

const TOOLTIP_STYLE = {
  contentStyle: { backgroundColor: 'var(--popover)', borderColor: 'var(--border)', color: 'var(--popover-foreground)' },
  labelStyle: { color: 'var(--popover-foreground)' },
  itemStyle: { color: 'var(--popover-foreground)' },
} as const;

const toNumber = (value: string | null) => (value === null ? null : Number(value));

/** Per bucket one stacked bar: actual, explained by causes and not explained by a cause as the server states them (drawn, never summed here; page 39 Ask 1). */
export function PlanTrendBars({ rows, uom }: { rows: readonly PlanBar[]; uom: string }) {
  const { axis, number } = useNumberFormat();
  const points = rows.map((row) => ({ label: row.label, actual: toNumber(row.actual), explained: toNumber(row.explained), unexplained: toNumber(row.unexplained) }));
  const drawn = plural(rows.filter((row) => !row.gap).length, 'period', 'periods');
  return (
    <ChartFigure caption={`Stacked bar chart in ${uom} of actual output, loss explained by causes and loss not explained by a cause over ${drawn}.`} chartClassName="h-64 w-full" testId="plan-trend-chart">
      <ResponsiveContainer>
        <BarChart data={points} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} tickFormatter={tickFormatterOf(rows)} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={axis} />
          <Tooltip {...TOOLTIP_STYLE} formatter={(value: unknown) => (typeof value === 'number' ? `${number(value, 2)} ${uom}` : String(value))} />
          <Legend formatter={legendText} />
          {PLAN_BAR_SERIES.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} stackId="plan" fill={s.colour} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
