import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useNavigate, type To } from 'react-router-dom';
import type { WaterfallBarView } from '@/api/v2/types/period-overview';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { CHART_TOOLTIP_STYLE } from '@/features/ux-kit/chart-text';
import { waterfallBarLabel } from '../model/display';
import { waterfallTooltipEntry } from '../model/waterfall-tooltip';
import { carriesValueLabel, waterfallTone, type WaterfallTone } from '../model/waterfall-bars';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { WaterfallTick, WATERFALL_TICK_HEIGHT } from './waterfall-tick';

interface Point {
  name: string;
  /** [start, end] of the server bar, as numbers for drawing only */
  range: [number, number];
  bar: WaterfallBarView;
  /** the server's change (or total) as display text; empty when the bar carries no label (phones, owner D16) */
  valueText: string;
}

// totals neutral, losses red, gains green (waterfall convention); never the branding colour (owner 21 Oct 2026)
const COLOURS: Readonly<Record<WaterfallTone, string>> = { total: 'hsl(var(--chart-8))', loss: 'hsl(var(--chart-danger))', gain: 'hsl(var(--chart-success))' };

const LEGEND: Array<{ tone: WaterfallTone; label: string }> = [
  { tone: 'total', label: 'Total' },
  { tone: 'loss', label: 'Loss' },
  { tone: 'gain', label: 'Gain' },
];

const AXIS_TEXT = { fontSize: 11, fill: 'var(--muted-foreground)' };

function WaterfallLegend() {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground" data-testid="waterfall-legend" aria-label="Legend">
      {LEGEND.map(({ tone, label }) => (
        <li key={tone} className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLOURS[tone] }} />
          {label}
        </li>
      ))}
    </ul>
  );
}

export interface WaterfallChartProps {
  bars: readonly WaterfallBarView[];
  uom: string | null;
  /** drill-down of a bar (a click opens it); the caller lists the same targets as keyboard-reachable rows */
  barLink?: (bar: WaterfallBarView) => To | null;
}

/**
 * Floating bars of the server's [start, end] (Recharts range bars) labelled with the server's figures: nothing is summed
 * in the browser. The app's chart frame (owner P01): the 220 px plot, level ticks wrapped to three lines (none on a
 * phone, where the values table names the bars), horizontal grid lines only, the tooltip on the popover surface.
 */
export function WaterfallChart({ bars, uom, barLink }: WaterfallChartProps) {
  const { axis, decimal } = useNumberFormat();
  const navigate = useNavigate();
  // below 640 px only the totals are labelled (owner D16)
  const narrow = !useMediaQuery('(min-width: 640px)', true);
  const unit = uom ? ` ${uom}` : '';
  const valueText = (bar: WaterfallBarView) => (carriesValueLabel(bar, narrow) ? decimal(bar.kind === 'total' ? bar.end : bar.delta ?? bar.end, 1) : '');
  const points: Point[] = bars.map((bar) => ({ name: waterfallBarLabel(bar), range: [Number(bar.start), Number(bar.end)], bar, valueText: valueText(bar) }));
  const first = bars[0];
  const last = bars[bars.length - 1];
  const caption = first && last
    ? `Waterfall of ${bars.length} bars from ${waterfallBarLabel(first)} (${decimal(first.end)}${unit}) to ${waterfallBarLabel(last)} (${decimal(last.end)}${unit}).`
    : 'Waterfall with no bars.';
  return (
    <div className="min-w-0 space-y-2">
      <WaterfallLegend />
      <ChartFigure caption={caption} chartClassName={CHART_PLOT_CLASS} testId="waterfall-chart">
        <ResponsiveContainer>
          <BarChart data={points} margin={{ top: 18, right: 8, bottom: 0, left: 0 }} barCategoryGap="18%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="name" interval={0} tickLine={false} axisLine={{ stroke: 'var(--border)' }} height={narrow ? 8 : WATERFALL_TICK_HEIGHT} tick={narrow ? false : <WaterfallTick />} />
            <YAxis tick={AXIS_TEXT} tickLine={false} axisLine={false} width={56} tickFormatter={axis} label={{ value: uom ?? 'unit unknown', angle: -90, position: 'insideLeft', offset: 8, style: { ...AXIS_TEXT, textAnchor: 'middle' } }} />
            <Tooltip
              {...CHART_TOOLTIP_STYLE}
              cursor={{ fill: 'var(--muted)', opacity: 0.4 }}
              separator=": "
              labelStyle={{ display: 'none' }}
              formatter={(_value: unknown, _name: string, item: { payload?: Point }) => (item.payload ? waterfallTooltipEntry(item.payload, decimal, unit) : '')}
            />
            <Bar dataKey="range" maxBarSize={56} radius={2} isAnimationActive={false}>
              {points.map((p) => {
                const to = barLink?.(p.bar) ?? null;
                return <Cell key={p.bar.key} fill={COLOURS[waterfallTone(p.bar)]} cursor={to ? 'pointer' : undefined} onClick={to ? () => navigate(to) : undefined} />;
              })}
              <LabelList dataKey="valueText" position="top" style={{ fontSize: 11, fill: 'var(--foreground)' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartFigure>
    </div>
  );
}
