import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MultiCheckSelect } from './multi-check-select';

const OPTIONS = [
  { value: 'downtime', label: 'Downtime' },
  { value: 'slowdown', label: 'Slowdown' },
  { value: 'quality_loss', label: 'Quality loss' },
];

const kinds = (selected: string[]) => (
  <MultiCheckSelect label="Kind" allLabel="All kinds" manyLabel={(count) => `${count} kinds`} widthClass="w-40" options={OPTIONS} selected={selected} onChange={vi.fn()} testId="filter-physical-types" />
);

describe('MultiCheckSelect: named by its options (page 29 ruling 3, opt-in)', () => {
  it('with allLabel the trigger reads the options’ words, the accessible name keeps the field', () => {
    const { rerender } = render(kinds([]));
    const trigger = screen.getByTestId('filter-physical-types');
    expect(trigger).toHaveTextContent(/^All kinds$/);
    expect(trigger).toHaveAccessibleName('Kind: All kinds');
    expect(trigger.className).toContain('w-40');
    rerender(kinds(['downtime']));
    expect(trigger).toHaveTextContent(/^Downtime$/);
    expect(trigger).toHaveAccessibleName('Kind: Downtime');
    rerender(kinds(['downtime', 'slowdown']));
    expect(trigger).toHaveTextContent(/^Downtime, Slowdown$/);
    rerender(kinds(['downtime', 'slowdown', 'quality_loss']));
    expect(trigger).toHaveTextContent(/^3 kinds$/);
    expect(trigger).toHaveAccessibleName('Kind: 3 kinds');
  });

  it('without the opt-ins nothing changes ("Units: All")', () => {
    render(<MultiCheckSelect label="Units" options={OPTIONS} selected={[]} onChange={vi.fn()} testId="units" />);
    expect(screen.getByTestId('units')).toHaveTextContent(/^Units: All$/);
    expect(screen.getByTestId('units')).toHaveAccessibleName('Units: All');
  });
});
