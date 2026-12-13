import { paretoNameLines } from './pareto-layout';

const LINE_HEIGHT = 14;
/** Moves a 12 px line's middle onto the bar's middle. */
const BASELINE = 4;

interface TickProps {
  x?: number;
  y?: number;
  payload?: { value?: unknown };
}

/**
 * A group name beside its bar (owner 13 Dec 2026, round 2: readable labels, no overlap): right-aligned to the axis, centred
 * on the bar, on up to two lines; the full name is the label's hover title and the bar's tooltip.
 */
export function ParetoNameTick({ x = 0, y = 0, payload }: TickProps) {
  const name = String(payload?.value ?? '');
  const lines = paretoNameLines(name);
  const first = BASELINE - ((lines.length - 1) * LINE_HEIGHT) / 2;
  return (
    <text x={x} y={y} textAnchor="end" fontSize={12} fill="var(--muted-foreground)" data-testid="pareto-name">
      <title>{name}</title>
      {lines.map((line, index) => (
        <tspan key={index} x={x} dy={index === 0 ? first : LINE_HEIGHT}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
