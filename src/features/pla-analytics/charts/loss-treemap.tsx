import { useNavigate, type To } from 'react-router-dom';
import { ResponsiveContainer, Tooltip, Treemap } from 'recharts';
import type { LossTreeGroupView } from '@/api/v2/types/pla-analytics';
import { currencyDigits } from '@/features/display-currency/money-format';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ChartFigure } from '@/features/ux-kit/chart-figure';
import { TreemapTile } from './treemap-tile';

interface Leaf {
  name: string;
  /** the server amount as a number, for the tile area only */
  size: number;
  amount: string;
  /** where the tile leads: the same records as its table row (owner D11-1); the table row is the keyboard path */
  to: To | null;
  [key: string]: unknown;
}

/**
 * Treemap of the server's loss groups (lazy chunk, plan 3.6): tile areas are the server amounts; groups
 * without an amount (unvalued) are not drawn — the table lists them with their reason. Tiles are drawn in chart
 * series 1 and named only where the name fits (D16 chart pass).
 */
export function LossTreemap({ groups, unit, linkOf }: { groups: readonly LossTreeGroupView[]; unit: string | null; linkOf?: (group: LossTreeGroupView) => To | null }) {
  const navigate = useNavigate();
  const leaves: Leaf[] = groups.flatMap((g) =>
    g.amount === null || g.amount.startsWith('-') || /^0(\.0*)?$/.test(g.amount) ? [] : [{ name: g.label ?? 'Not coded', size: Number(g.amount), amount: g.amount, to: linkOf?.(g) ?? null }],
  );
  const { decimal } = useNumberFormat();
  if (leaves.length === 0) return null;
  const caption = `Treemap of ${leaves.length} loss groups sized by amount${unit ? ` (${unit})` : ''}; the table lists every group with its figure.`;
  return (
    <ChartFigure caption={caption} chartClassName="h-64 w-full" testId="loss-treemap">
      <ResponsiveContainer>
        <Treemap
          data={leaves}
          dataKey="size"
          nameKey="name"
          content={<TreemapTile />}
          isAnimationActive={false}
          onClick={(node) => {
            // the tile's own leaf, by its name (Recharts hands back its node, not our leaf)
            const to = leaves.find((leaf) => leaf.name === node.name)?.to;
            if (to) navigate(to);
          }}
        >
          <Tooltip formatter={(_value: unknown, _name: string, item: { payload?: Leaf }) => `${decimal(item.payload?.amount, currencyDigits(unit))} ${unit ?? ''}`} />
        </Treemap>
      </ResponsiveContainer>
    </ChartFigure>
  );
}
