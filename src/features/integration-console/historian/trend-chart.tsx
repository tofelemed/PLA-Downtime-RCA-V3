import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate, formatDateTime, formatTime, useCalendarPreference } from '@/lib/dates';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { plural } from '@/features/ux-kit/format/plural';
import type { TrendGap, TrendPoint } from './historian-model';
import { ChartFigure } from '@/features/ux-kit/chart-figure';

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
  /** label the time axis with dates instead of times */
  multiDay: boolean;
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
 * Step trend of stored samples per signal on the plant clock (lazy chunk with Recharts). Each signal is one or more line
 * pieces of one colour and one legend entry; the line breaks at gaps longer than the signal bridges and the tooltip at a
 * break names the gap. Nothing is filled.
 */
export function TrendChart({ series, timezone, multiDay }: TrendChartProps) {
  const preference = useCalendarPreference();
  const options = { timeZone: timezone, ...preference };
  const { axis, number } = useNumberFormat();
  // sample values in the plant's digits (display only; up to 4 decimals as stored)
  const value = (raw: unknown) => (typeof raw === 'number' ? number(raw, 4) : String(raw));
  const iso = (ms: number) => new Date(ms).toISOString();
  const tick = (ms: number) => (multiDay ? formatDate : formatTime)(iso(ms), options);
  const time = (ms: number) => (multiDay ? formatDateTime : formatTime)(iso(ms), options);
  const label = (raw: unknown) => {
    if (typeof raw !== 'number') return '';
    const gap = gapText(series, raw, time);
    return gap ? `${formatDateTime(iso(raw), options)} · ${gap}` : formatDateTime(iso(raw), options);
  };
  const caption = `Step trend of the stored samples of ${plural(series.length, 'signal', 'signals', number)} (${series.map((entry) => entry.name).join(', ')}) on the plant clock.`;
  return (
    <ChartFigure caption={caption} chartClassName="h-80 w-full" testId="historian-trend-chart">
      <ResponsiveContainer>
        <LineChart margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={tick} tick={{ fontSize: 11 }} allowDuplicatedCategory={false} />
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
