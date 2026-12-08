import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlantTotalNote } from './plant-total-note';

const UNITS = [
  { id: 'e', code: 'Extruder1' },
  { id: 'b', code: 'BAG1' },
  { id: 'p', code: 'POLY1' },
  { id: 'd', code: 'DRY1' },
];

describe('PlantTotalNote (5.7b, F01)', () => {
  it('names the counted and left-out units once; nothing when none is left out', () => {
    const { container, rerender } = render(
      <PlantTotalNote plantTotal={{ countedUnitIds: ['e', 'b'], leftOutUnitIds: ['p', 'd'], basis: 'flagged', countedFeedsCounted: [] }} units={UNITS} />,
    );
    expect(screen.getByText('Plant total counts Extruder1, BAG1. POLY1, DRY1 feed them and are not added.')).toBeInTheDocument();
    rerender(<PlantTotalNote plantTotal={{ countedUnitIds: ['e', 'b'], leftOutUnitIds: [], basis: 'flagged', countedFeedsCounted: [] }} units={UNITS} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<PlantTotalNote plantTotal={null} units={UNITS} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('warns when a counted unit feeds another counted unit (S-c)', () => {
    render(<PlantTotalNote plantTotal={{ countedUnitIds: ['e', 'b'], leftOutUnitIds: [], basis: 'flagged', countedFeedsCounted: ['e'] }} units={UNITS} />);
    expect(screen.getByText("Extruder1 feeds another counted unit: check 'Counts in plant total'.")).toBeInTheDocument();
  });

  it('an id the units query does not know shows as the id, never an empty name', () => {
    render(<PlantTotalNote plantTotal={{ countedUnitIds: ['e'], leftOutUnitIds: ['x'], basis: 'flagged', countedFeedsCounted: [] }} units={UNITS} />);
    expect(screen.getByText('Plant total counts Extruder1. x feed them and are not added.')).toBeInTheDocument();
  });
});
