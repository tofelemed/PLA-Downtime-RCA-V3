/** The loss treemap's tile label: font, inset and a generous width a character (0.6 em), so a drawn label always fits. */
export const TILE_LABEL = { font: 14, inset: 8, charWidth: 14 * 0.6 } as const;

/** True when the name fits inside the tile with its inset on both sides (D16 chart pass: no clipped or overlapping label). */
export function tileLabelFits(name: string, width: number, height: number): boolean {
  if (name.length === 0) return false;
  return width >= name.length * TILE_LABEL.charWidth + 2 * TILE_LABEL.inset && height >= TILE_LABEL.font + 2 * TILE_LABEL.inset;
}
