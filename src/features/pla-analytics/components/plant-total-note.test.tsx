import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlantTotalGlyph, PlantTotalNote } from './plant-total-note';

const UNITS = [
  { id: 'e', code: 'Extruder1' },
  { id: 'b', code: 'BAG1' },
  { id: 'p', code: 'POLY1' },
  { id: 'd', code: 'DRY1' },
  { id: 'l2', code: 'EXT-Line2' },
];

describe('PlantTotalNote (5.7b, F01)', () => {
  it('names the counted and left-out units once; nothing when none is left out', () => {
    const { container, rerender } = render(
      <PlantTotalNote plantTotal={{ countedUnitIds: ['e', 'b'], leftOutUnitIds: ['p', 'd'], basis: 'flagged', countedFeedsCounted: [], upstreamUnitIds: ['p', 'd'] }} units={UNITS} />,
    );
    expect(screen.getByText('Plant total counts Extruder1, BAG1. POLY1, DRY1 feed them and are not added.')).toBeInTheDocument();
    rerender(<PlantTotalNote plantTotal={{ countedUnitIds: ['e', 'b'], leftOutUnitIds: [], basis: 'flagged', countedFeedsCounted: [], upstreamUnitIds: [] }} units={UNITS} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<PlantTotalNote plantTotal={null} units={UNITS} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says "feeds" only for a unit upstream of a counted unit in the flow map; a downstream or unconnected unit is only not added (fix wave 8)', () => {
    render(
      <PlantTotalNote
        plantTotal={{ countedUnitIds: ['e'], leftOutUnitIds: ['p', 'd', 'b', 'l2'], basis: 'flagged', countedFeedsCounted: [], upstreamUnitIds: ['p', 'd'] }}
        units={UNITS}
      />,
    );
    expect(screen.getByText('Plant total counts Extruder1. POLY1, DRY1 feed it and are not added. BAG1, EXT-Line2 are not added.')).toBeInTheDocument();
  });

  it('one unit left out reads in the singular; a server without the upstream list says only "not added"', () => {
    const { rerender } = render(
      <PlantTotalNote plantTotal={{ countedUnitIds: ['e'], leftOutUnitIds: ['d'], basis: 'flagged', countedFeedsCounted: [], upstreamUnitIds: ['d'] }} units={UNITS} />,
    );
    expect(screen.getByText('Plant total counts Extruder1. DRY1 feeds it and is not added.')).toBeInTheDocument();
    rerender(<PlantTotalNote plantTotal={{ countedUnitIds: ['e'], leftOutUnitIds: ['b'], basis: 'flagged', countedFeedsCounted: [] }} units={UNITS} />);
    expect(screen.getByText('Plant total counts Extruder1. BAG1 is not added.')).toBeInTheDocument();
  });

  it('warns when a counted unit feeds another counted unit (S-c)', () => {
    render(<PlantTotalNote plantTotal={{ countedUnitIds: ['e', 'b'], leftOutUnitIds: [], basis: 'flagged', countedFeedsCounted: ['e'], upstreamUnitIds: [] }} units={UNITS} />);
    expect(screen.getByText("Extruder1 feeds another counted unit: check 'Counts in plant total'.")).toBeInTheDocument();
  });

  it('an id the units query does not know shows as the id, never an empty name', () => {
    render(<PlantTotalNote plantTotal={{ countedUnitIds: ['e'], leftOutUnitIds: ['x'], basis: 'flagged', countedFeedsCounted: [], upstreamUnitIds: ['x'] }} units={UNITS} />);
    expect(screen.getByText('Plant total counts Extruder1. x feeds it and is not added.')).toBeInTheDocument();
  });
});

describe('PlantTotalGlyph (the "!" of a card, owner P01 D4)', () => {
  it('says the whole note in one hover line, the feeding warning after the left-out sentence; nothing when there is nothing to say', () => {
    const plantTotal = { countedUnitIds: ['e', 'b'], leftOutUnitIds: ['p'], basis: 'flagged' as const, countedFeedsCounted: ['e'], upstreamUnitIds: ['p'] };
    const { unmount } = render(<PlantTotalGlyph plantTotal={plantTotal} units={UNITS} />);
    expect(screen.getByTestId('plant-total-note')).toHaveAccessibleName("Plant total counts Extruder1, BAG1. POLY1 feeds them and is not added. Extruder1 feeds another counted unit: check 'Counts in plant total'.");
    unmount();
    const { container } = render(<PlantTotalGlyph plantTotal={{ countedUnitIds: ['e'], leftOutUnitIds: [], basis: 'flagged', countedFeedsCounted: [], upstreamUnitIds: [] }} units={UNITS} />);
    expect(container).toBeEmptyDOMElement();
  });
});
