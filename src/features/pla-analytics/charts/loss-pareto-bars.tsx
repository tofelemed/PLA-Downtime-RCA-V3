import { useNavigate, type To } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { LossTreeGroupView, LossTreeMetric } from '@/api/v2/types/pla-analytics';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { CHART_TOOLTIP_STYLE } from '@/features/ux-kit/chart-text';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { amountText } from '../model/display';

/** The largest groups drawn; the table under the chart lists every group with its figure. */
export const PARETO_BARS = 10;
/** The category axis: room for a reason's code and the start of its name; the tooltip keeps the full name. */
const NAME_AXIS_WIDTH = 168;
const NAME_CHARS = 26;

interface ParetoPoint {
  name: string;
  /** the server amount as a number, for the bar length only (drawing, never printed) */
  size: number;
  group: LossTreeGroupView;
  to: To | null;
}

export interface LossParetoBarsProps {
  /** the server's groups of one unit or currency, largest first (server order) */
  groups: readonly LossTreeGroupView[];
  unit: string | null;
  metric: LossTreeMetric;
  /** where a bar leads: the same records as its table row (owner D11-1); the table row is the keyboard path */
  linkOf?: (group: LossTreeGroupView) => To | null;
}

const drawable = (amount: string | null): amount is string => amount !== null && !amount.startsWith('-') && !/^0(\.0*)?$/.test(amount);
const shortName = (name: string) => (name.length > NAME_CHARS ? `${name.slice(0, NAME_CHARS - 1)}…` : name);

/**
 * The loss tree's chart (owner 13 Dec 2026, "fix visualization"): a Pareto of the largest groups as horizontal bars in the
 * loss red, largest on top, in the server's order and amounts; unvalued, zero and negative groups are not drawn (the table
 * lists them with their reason). A bar opens the same records as its table row.
 */
export function LossParetoBars({ groups, unit, metric, linkOf }: LossParetoBarsProps) {
  const navigate = useNavigate();
  const { axis, digits } = useNumberFormat();
  const points: ParetoPoint[] = groups
    .flatMap((group) => (drawable(group.amount) ? [{ name: group.label ?? 'Not coded', size: Number(group.amount), group, to: linkOf?.(group) ?? null }] : []))
    .slice(0, PARETO_BARS);
  if (points.length === 0) return null;
  const caption = `Bar chart of the ${plural(points.length, 'largest loss group', 'largest loss groups')}${unit ? ` in ${unit}` : ''}, largest first; the table lists every group with its figure.`;
  return (
    <ChartFigure caption={caption} chartClassName={CHART_PLOT_CLASS} testId="loss-pareto-chart">
      <ResponsiveContainer>
        <BarChart data={points} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 12 }} tickFormatter={axis} />
          <YAxis type="category" dataKey="name" width={NAME_AXIS_WIDTH} interval={0} tick={{ fontSize: 12 }} tickFormatter={(value: unknown) => shortName(String(value))} />
          <Tooltip {...CHART_TOOLTIP_STYLE} cursor={{ fill: 'var(--muted)' }} formatter={(_value: unknown, _name: string, item: { payload?: ParetoPoint }) => (item.payload ? amountText(item.payload.group, metric, digits) : '')} />
          <Bar
            dataKey="size"
            name={metric === 'qty' ? 'Lost quantity' : 'Loss value'}
            fill="hsl(var(--chart-danger))"
            isAnimationActive={false}
            cursor="pointer"
            onClick={(point: { payload?: ParetoPoint }) => {
              const to = point.payload?.to;
              if (to) navigate(to);
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
