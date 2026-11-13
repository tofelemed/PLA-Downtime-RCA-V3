import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { PlantMonthInput } from './plant-month-input';

describe('PlantMonthInput (page 37 ruling 28: opt-in calendar)', () => {
  it('names the months in the calendar given, on a Gregorian display plant', () => {
    render(<PlantMonthInput id="m" value="1405-07" latest="1405-08" calendar="persian" onChange={() => undefined} />);
    const select = screen.getByRole('combobox');
    expect(select).toHaveDisplayValue('Mehr 1405');
    expect(within(select).getAllByRole('option')).toHaveLength(24);
    expect(within(select).getByRole('option', { name: 'Aban 1405' })).toBeInTheDocument();
  });

  it('without it, the display calendar names the months as before', () => {
    render(<PlantMonthInput id="m" value="2026-10" latest="2026-11" onChange={() => undefined} />);
    expect(screen.getByRole('combobox')).toHaveDisplayValue('October 2026');
  });
});
