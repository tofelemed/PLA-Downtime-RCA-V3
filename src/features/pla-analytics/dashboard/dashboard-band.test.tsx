import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { DASHBOARD_PRESETS } from '../model/dashboard-scope';
import { DashboardBand } from './dashboard-band';
import { dashboardNodeText, dashboardNoteText } from './dashboard-node';

const names = { plantName: 'HDPE plant', unitName: () => 'HDPE Extruder 1' };
const unit = { id: 'u1', code: 'EX1', name: 'HDPE Extruder 1' };
const asset = { id: 'a1', code: 'D1', name: 'Main drive and gearbox', unitId: 'u1' };

describe('page 39 band (rulings 2, 3)', () => {
  it('names the node: the whole plant, the unit, the asset with its unit', () => {
    expect(dashboardNodeText(null, names)).toBe('HDPE plant · whole plant');
    expect(dashboardNodeText({ unit }, names)).toBe('HDPE Extruder 1');
    expect(dashboardNodeText({ asset }, names)).toBe('Main drive and gearbox · HDPE Extruder 1');
  });

  it('says one note only when it applies', () => {
    expect(dashboardNoteText({ unit }, { ...names, orgOnly: false })).toBeNull();
    expect(dashboardNoteText({ asset }, { ...names, orgOnly: false })).toBe("OEE, production and downtime are reported per unit: they show HDPE Extruder 1, the selected asset's unit.");
    expect(dashboardNoteText(null, { ...names, orgOnly: true })).toBe('Organization-wide figures are not available yet: showing HDPE plant.');
  });

  it('offers the presets as today and reads the node and the window', () => {
    render(<DashboardBand nodeText="HDPE plant · whole plant" note={null} orgOnly={false} window="30d" onWindow={vi.fn()} />);
    const band = screen.getByRole('group', { name: 'Dashboard scope' });
    const select = within(band).getByRole('combobox', { name: 'Time period' });
    expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual(DASHBOARD_PRESETS.map((preset) => preset.label));
    expect(select).toHaveAttribute('data-testid', 'dashboard-window');
    expect(within(band).getByTestId('dashboard-node')).toHaveTextContent('HDPE plant · whole plant');
  });
});
