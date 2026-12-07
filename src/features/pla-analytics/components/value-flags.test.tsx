import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ValueFlags } from './value-flags';

describe('Value flags (owner D16, UI review 7.4, X13)', () => {
  it('"partly valued" is a warning status badge with its glyph and the same words', () => {
    render(<ValueFlags status="mixed" />);
    const partly = screen.getByText('partly valued');
    expect(partly).toHaveAttribute('data-tone', 'warning');
    expect(partly.querySelector('svg')).not.toBeNull();
  });

  it('USD only: no provisional exchange-rate mark (P2 fix wave 4)', () => {
    render(<ValueFlags status="mixed" />);
    expect(screen.queryByTestId('fx-provisional-mark')).toBeNull();
    expect(screen.queryByText(/provisional rate|exchange rate/)).toBeNull();
  });

  it('the flags sit under the figure and may wrap there, never widening the value cell', () => {
    render(<ValueFlags status="mixed" />);
    const holder = screen.getByTestId('value-flags');
    expect(holder).toHaveClass('flex', 'flex-wrap');
    expect(holder).toHaveClass('whitespace-normal');
  });

  it('nothing when the value is fully valued', () => {
    const { container } = render(<ValueFlags status="valued" />);
    expect(container).toBeEmptyDOMElement();
  });
});
