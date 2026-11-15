import { CHART_SERIES } from '@/features/ux-kit/chart-series';
import { TILE_LABEL, tileLabelFits } from './treemap-label';

/** One loss group's tile as Recharts' Treemap hands it to its `content`. */
export interface TreemapTileProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  depth?: number;
  name?: string;
}

/** The tiles' series (one series: the tile area is the amount; the table and tooltip name every group). */
const TILE_FILL = CHART_SERIES[1];
/**
 * Series 1 has the value of the primary action in both themes, so the label takes the primary action's text token:
 * white on the Day tile, the dark page colour on the Night tile (6.1:1 and above).
 */
const LABEL_FILL = 'var(--traverse-action-on)';

/**
 * A loss-tree tile (D16, UI review 3.11): the rectangle in chart series 1, and the group's name only where it fits;
 * smaller tiles carry no text, and the tooltip and the table beside the chart keep every name and figure.
 */
export function TreemapTile({ x = 0, y = 0, width = 0, height = 0, depth = 0, name = '' }: TreemapTileProps) {
  if (depth < 1) return null;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={TILE_FILL} stroke="var(--background)" />
      {tileLabelFits(name, width, height) && (
        <text x={x + TILE_LABEL.inset} y={y + height / 2} dominantBaseline="central" fontSize={TILE_LABEL.font} fill={LABEL_FILL}>
          {name}
        </text>
      )}
    </g>
  );
}
