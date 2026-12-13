import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { CHART_TOOLTIP_STYLE } from '@/features/ux-kit/chart-text';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { Ladder, LadderPoint, LadderTone } from './rate-ladder-model';

// rates neutral, a step down red, a step up amber (the Overview waterfall's convention; never the branding colour)
const COLOURS: Readonly<Record<LadderTone, string>> = { rate: 'hsl(var(--chart-8))', gap: 'hsl(var(--chart-danger))', over: 'hsl(var(--chart-warning))' };
const LEGEND: Readonly<Record<LadderTone, string>> = { rate: 'Approved rate', gap: 'Gap to the next rate', over: 'Next rate is higher' };
const AXIS_TEXT = { fontSize: 12, fill: 'var(--muted-foreground)' };

function LadderLegend({ tones }: { tones: readonly LadderTone[] }) {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground" data-testid="rate-ladder-legend" aria-label="Legend">
      {tones.map((tone) => (
        <li key={tone} className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLOURS[tone] }} />
          {LEGEND[tone]}
        </li>
      ))}
    </ul>
  );
}

/**
 * The rate ladder (chart frame, owner P01): nameplate → demonstrated → sustained → planning as bars from zero, the server's
 * step between two rates as a floating bar between them, each labelled with the server's figure; horizontal grid lines
 * only, the unit on the value axis, the hover on the popover surface.
 */
export function RateLadderChart({ ladder }: { ladder: Ladder }) {
  const { axis } = useNumberFormat();
  const tones = (['rate', 'gap', 'over'] as const).filter((tone) => ladder.points.some((point) => point.tone === tone));
  const ticks = new Map(ladder.points.map((point) => [point.key, point.tick]));
  const caption = `Rate ladder: ${ladder.points.map((point) => point.hover).join('; ')}.`;
  return (
    <div className="min-w-0 space-y-2">
      <LadderLegend tones={tones} />
      <ChartFigure caption={caption} chartClassName={CHART_PLOT_CLASS} testId="rate-ladder-chart">
        <ResponsiveContainer>
          <BarChart data={ladder.points} margin={{ top: 20, right: 8, bottom: 0, left: 0 }} barCategoryGap="24%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="key" interval={0} tickLine={false} axisLine={{ stroke: 'var(--border)' }} height={24} tick={AXIS_TEXT} tickFormatter={(key: string) => ticks.get(key) ?? ''} />
            <YAxis tick={AXIS_TEXT} tickLine={false} axisLine={false} width={56} tickFormatter={axis} label={{ value: ladder.unit ?? 'unit unknown', angle: -90, position: 'insideLeft', offset: 8, style: { ...AXIS_TEXT, textAnchor: 'middle' } }} />
            <Tooltip {...CHART_TOOLTIP_STYLE} cursor={{ fill: 'var(--muted)', opacity: 0.4 }} separator="" labelStyle={{ display: 'none' }} formatter={(_value: unknown, _name: string, item: { payload?: LadderPoint }) => [item.payload?.hover ?? '', '']} />
            <Bar dataKey="range" maxBarSize={64} radius={2} isAnimationActive={false}>
              {ladder.points.map((point) => (
                <Cell key={point.key} fill={COLOURS[point.tone]} />
              ))}
              <LabelList dataKey="label" position="top" style={{ fontSize: 12, fill: 'var(--foreground)' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartFigure>
    </div>
  );
}
