import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DecimalInput } from './decimal-input';
import { FormField } from './form-field';

describe('DecimalInput inside a FormField (X24)', () => {
  it('a field error marks the input invalid and describes it, so it takes the danger border like every other field', () => {
    render(
      <FormField id="qty" label="Change (t)" error="Enter the correction, e.g. -5 (not zero)">
        <DecimalInput id="qty" value={null} onChange={vi.fn()} allowNegative />
      </FormField>,
    );
    const input = screen.getByRole('textbox', { name: 'Change (t)' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter the correction, e.g. -5 (not zero)');
  });

  it('its own parse error still marks it invalid and describes it, together with the field hint', () => {
    render(
      <FormField id="qty" label="Quantity" hint="In tonnes">
        <DecimalInput id="qty" value={null} onChange={vi.fn()} />
      </FormField>,
    );
    const input = screen.getByRole('textbox', { name: 'Quantity' });
    expect(input).toHaveAttribute('aria-invalid', 'false');
    fireEvent.change(input, { target: { value: '1.2.3' } });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2);
  });
});
