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

/** The loss red of the chart palette, as before the chart pass (owner D34: industry-standard chart colours). */
const TILE_FILL = 'hsl(var(--chart-danger))';
/**
 * The label in the text token that flips with the theme: white on the Day loss red (5.3:1), the dark page colour on
 * the lighter Night red (6.8:1).
 */
const LABEL_FILL = 'var(--traverse-action-on)';

/**
 * A loss-tree tile (D16, UI review 3.11): the rectangle in the loss red, and the group's name only where it fits;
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
