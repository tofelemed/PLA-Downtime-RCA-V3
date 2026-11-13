import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BandFacts, BandReadOnlyField } from './band-read-only-field';

describe('BandReadOnlyField (page 30 P3, extracted from page 20)', () => {
  it('a read-only, focusable field named by its label, wrapping below 640 px', () => {
    render(
      <>
        <BandReadOnlyField label="Event" testId="field">Stop · 17 Oct 08:00–09:00</BandReadOnlyField>
        <BandFacts testId="facts">HDPE Extruder 1 · 1 h</BandFacts>
      </>,
    );
    const field = screen.getByRole('textbox', { name: 'Event' });
    expect(field).toHaveAttribute('aria-readonly', 'true');
    expect(field).toHaveAttribute('tabindex', '0');
    expect(field).toHaveTextContent('Stop · 17 Oct 08:00–09:00');
    expect(field.className).toContain('sm:whitespace-nowrap');
    expect(field.className).toContain('max-w-full');
    expect(screen.getByTestId('facts')).toHaveClass('text-muted-foreground');
  });
});
