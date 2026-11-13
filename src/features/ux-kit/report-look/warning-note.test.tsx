import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WarningNote } from './warning-note';

describe('WarningNote', () => {
  it('is one paragraph with the warning bar, glyph and bold lead', () => {
    render(<WarningNote lead="Totals are incomplete:" testId="note">2 periods are not approved.</WarningNote>);
    const note = screen.getByTestId('note');
    expect(note.tagName).toBe('P');
    expect(note).toHaveAttribute('role', 'status');
    expect(note.className).toContain('border-status-warning-fg');
    expect(screen.getByText('Totals are incomplete:').tagName).toBe('STRONG');
  });

  it('opt-in as="div" holds a list (the re-evaluate notice of page 19, ruling 7) in the same look', () => {
    render(
      <WarningNote lead="The failure mode recurs." testId="note" as="div">
        <ul>
          <li>Same failure repeating</li>
        </ul>
      </WarningNote>,
    );
    const note = screen.getByTestId('note');
    expect(note.tagName).toBe('DIV');
    expect(note.className).toContain('bg-status-warning-bg');
    expect(screen.getByRole('listitem')).toHaveTextContent('Same failure repeating');
  });
});
