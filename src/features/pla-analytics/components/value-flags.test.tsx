import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ValueFlags } from './value-flags';

describe('Value flags (owner D16, UI review 7.4, X13)', () => {
  it('"partly valued" and "provisional rate" are warning status badges with their glyph and the same words', () => {
    render(<ValueFlags status="mixed" fxProvisional />);
    const partly = screen.getByText('partly valued');
    const fx = screen.getByTestId('fx-provisional-mark');
    expect(fx).toHaveTextContent('provisional rate');
    for (const badge of [partly, fx]) {
      expect(badge).toHaveAttribute('data-tone', 'warning');
      expect(badge.querySelector('svg')).not.toBeNull();
    }
  });

  it('the flags sit under the figure and may wrap there, never widening the value cell', () => {
    render(<ValueFlags status="mixed" fxProvisional />);
    const holder = screen.getByTestId('value-flags');
    expect(holder).toHaveClass('flex', 'flex-wrap');
    expect(holder).toHaveClass('whitespace-normal');
  });

  it('nothing when the value is fully valued at a final rate', () => {
    const { container } = render(<ValueFlags status="valued" fxProvisional={false} />);
    expect(container).toBeEmptyDOMElement();
  });
});
