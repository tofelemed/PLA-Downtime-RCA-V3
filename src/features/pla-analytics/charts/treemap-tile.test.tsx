import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { tileLabelFits } from './treemap-label';
import { TreemapTile } from './treemap-tile';

const tile = (width: number, height: number, name = 'Main drive and gearbox') => (
  <svg>
    <TreemapTile x={0} y={0} width={width} height={height} depth={1} name={name} />
  </svg>
);

/** D16 chart pass (UI review 3.11): a tile is labelled only where its name fits; the tooltip and the table keep every figure. */
describe('Treemap tile labels', () => {
  it('fits a name only in a tile wide and tall enough for it', () => {
    expect(tileLabelFits('Quality', 120, 40)).toBe(true);
    expect(tileLabelFits('Main drive and gearbox', 120, 40)).toBe(false);
    expect(tileLabelFits('Quality', 120, 18)).toBe(false);
    expect(tileLabelFits('', 120, 40)).toBe(false);
  });

  it('draws the name on a large tile and no text on a small one', () => {
    const large = render(tile(320, 120));
    expect(screen.getByText('Main drive and gearbox')).toBeInTheDocument();
    large.unmount();
    const small = render(tile(60, 30));
    expect(screen.queryByText('Main drive and gearbox')).toBeNull();
    expect(small.container.querySelector('text')).toBeNull();
    expect(small.container.querySelector('rect')).not.toBeNull();
  });

  it('fills the tile with the loss red as before (owner D34) and writes its name in the theme-flipping text token', () => {
    const { container } = render(tile(320, 120));
    expect(container.querySelector('rect')).toHaveAttribute('fill', 'hsl(var(--chart-danger))');
    expect(container.querySelector('text')).toHaveAttribute('fill', 'var(--traverse-action-on)');
  });

  it('draws nothing for the root node (the tiles cover it)', () => {
    const { container } = render(
      <svg>
        <TreemapTile x={0} y={0} width={400} height={200} depth={0} name="root" />
      </svg>,
    );
    expect(container.querySelector('rect')).toBeNull();
  });
});
