import { useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDateTime, formatTime, useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { plural } from '@/features/ux-kit/format/plural';
import type { TrendGap, TrendPoint } from './historian-model';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { maxTicksFor, trendTicks } from './trend-axis';

export interface TrendSeries {
  id: string;
  name: string;
  /** the line's pieces: it breaks where the samples are further apart than the signal bridges (page 59 Ask 59.2) */
  segments: readonly (readonly TrendPoint[])[];
  gaps: readonly TrendGap[];
}

export interface TrendChartProps {
  series: readonly TrendSeries[];
  timezone: string;
  /** a period over two days: the gap words in the tooltip carry the date */
  multiDay: boolean;
  /** the period chosen, the axis's whole width (a time scale: a stretch without samples stays empty) */
  span: { from: number; to: number };
}

const COLORS = [1, 2, 3, 4, 5].map((n) => `hsl(var(--chart-${n}))`);

/** "No samples 10:05 – 11:30" for the gap that starts or ends at `t`, else null (display only). */
function gapText(series: readonly TrendSeries[], t: number, time: (ms: number) => string): string | null {
  for (const entry of series) {
    const gap = entry.gaps.find((candidate) => candidate.from === t || candidate.to === t);
    if (gap) return `No samples ${time(gap.from)} – ${time(gap.to)}`;
  }
  return null;
}

/**
 * The time axis over the chosen period (UI review 59.6): ticks thinned to what the measured width fits, the date where
 * the day changes; a label read by the tick's instant.
 */
function useTrendAxis(span: TrendChartProps['span'], timeZone: string, pref: CalendarPreference) {
  const [width, setWidth] = useState<number | null>(null);
  const ticks = useMemo(() => trendTicks(span, { timeZone, pref }, maxTicksFor(width)), [span, timeZone, pref, width]);
  const labels = useMemo(() => new Map(ticks.map((tick) => [tick.at, tick.label])), [ticks]);
  return { ticks: ticks.map((tick) => tick.at), label: (ms: number) => labels.get(ms) ?? '', onResize: (next: number) => setWidth(next) };
}

/**
 * Step trend of stored samples per signal on the plant clock (lazy chunk with Recharts). Each signal is one or more line
 * pieces of one colour and one legend entry; the line breaks at gaps longer than the signal bridges and the tooltip at a
 * break names the gap. Nothing is filled.
 */
export function TrendChart({ series, timezone, multiDay, span }: TrendChartProps) {
  const preference = useCalendarPreference();
  const options = { timeZone: timezone, ...preference };
  const { axis, number } = useNumberFormat();
  const timeAxis = useTrendAxis(span, timezone, preference);
  // sample values in the plant's digits (display only; up to 4 decimals as stored)
  const value = (raw: unknown) => (typeof raw === 'number' ? number(raw, 4) : String(raw));
  const iso = (ms: number) => new Date(ms).toISOString();
  const time = (ms: number) => (multiDay ? formatDateTime : formatTime)(iso(ms), options);
  const label = (raw: unknown) => {
    if (typeof raw !== 'number') return '';
    const gap = gapText(series, raw, time);
    return gap ? `${formatDateTime(iso(raw), options)} · ${gap}` : formatDateTime(iso(raw), options);
  };
  const caption = `Step trend of the stored samples of ${plural(series.length, 'signal', 'signals', number)} (${series.map((entry) => entry.name).join(', ')}) on the plant clock.`;
  return (
    <ChartFigure caption={caption} chartClassName="h-80 w-full" testId="historian-trend-chart">
      <ResponsiveContainer onResize={timeAxis.onResize}>
        <LineChart margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="t" type="number" scale="time" domain={[span.from, span.to]} ticks={timeAxis.ticks} interval={0} tickFormatter={timeAxis.label} tick={{ fontSize: 11 }} allowDuplicatedCategory={false} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={axis} />
          <Tooltip labelFormatter={label} formatter={value} />
          <Legend />
          {series.flatMap((entry, index) =>
            entry.segments.map((segment, piece) => (
              <Line
                key={`${entry.id}-${piece}`}
                data={[...segment]}
                dataKey="value"
                name={entry.name}
                type="stepAfter"
                dot={false}
                isAnimationActive={false}
                stroke={COLORS[index % COLORS.length]}
                legendType={piece === 0 ? 'line' : 'none'}
              />
            )),
          )}
        </LineChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
