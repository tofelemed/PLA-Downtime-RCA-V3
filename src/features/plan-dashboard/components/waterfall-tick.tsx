import { wrapTick } from '@/features/ux-kit/chart-text';

/** Three 13 px lines under the axis and their gap: the axis height the wrapped step names need. */
export const WATERFALL_TICK_HEIGHT = 48;
const LINE_HEIGHT = 13;
const MAX_CHARS = 14;
const MAX_LINES = 3;

interface TickProps {
  x?: number;
  y?: number;
  payload?: { value?: unknown };
}

/**
 * A waterfall step name under its bar, level and wrapped to whole words on up to three lines (owner 13 Dec 2026: readable
 * axis ticks); Recharts passes the position and the category. The full name stays in the tooltip and the values table.
 */
export function WaterfallTick({ x = 0, y = 0, payload }: TickProps) {
  const lines = wrapTick(String(payload?.value ?? ''), MAX_CHARS, MAX_LINES);
  return (
    <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
      {lines.map((line, index) => (
        <tspan key={index} x={x} dy={index === 0 ? '0.71em' : LINE_HEIGHT}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
