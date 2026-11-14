import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { UnitBand } from './unit-band';

const UNITS = [{ value: 'u1', label: 'HDPE Extruder 1' }];

describe('UnitBand (page 38, shared with page 58)', () => {
  it('renders the band name, the field test id and the far end it is given', () => {
    render(<UnitBand label="Source priority scope" testId="authority-unit" units={UNITS} unitId="u1" onSelect={() => undefined} end={<a href="/connectivity">Connectivity</a>} />);
    const band = screen.getByRole('group', { name: 'Source priority scope' });
    expect(within(band).getByTestId('authority-unit')).toBeInTheDocument();
    expect(within(band).getByRole('combobox', { name: 'Unit' })).toHaveAttribute('placeholder', 'HDPE Extruder 1');
    expect(within(band).getByRole('link', { name: 'Connectivity' })).toBeInTheDocument();
  });

  it('page 38’s call renders as before: its band name and test id, no far end', () => {
    render(<UnitBand label="Measurement uncertainty scope" testId="budget-unit" units={UNITS} unitId="u1" onSelect={() => undefined} />);
    const band = screen.getByRole('group', { name: 'Measurement uncertainty scope' });
    expect(within(band).getByTestId('budget-unit')).toBeInTheDocument();
    expect(within(band).queryByRole('link')).toBeNull();
  });
});
