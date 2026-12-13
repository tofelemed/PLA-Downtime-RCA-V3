import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { WarnGlyph } from './warn-glyph';

describe('WarnGlyph (owner P01 D4: "!" after the label, one line on hover, no row)', () => {
  it('is a borderless glyph named by its line, in the warning colour', () => {
    render(<WarnGlyph text="Totals are incomplete: 0 % of periods approved (12 not approved yet)" />);
    const glyph = screen.getByRole('button', { name: /Totals are incomplete/ });
    expect(glyph).toHaveClass('border-0', 'bg-transparent', 'text-status-warning-fg');
  });

  it('shows its one line on keyboard focus', async () => {
    render(<WarnGlyph text="1 period has no approved plan" />);
    await userEvent.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('1 period has no approved plan');
  });

  it('several notices are one glyph: named by all of them, each on its own line on hover (owner 13 Dec 2026)', async () => {
    render(<WarnGlyph text={['Totals are incomplete.', '2 smaller groups not listed.']} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Totals are incomplete. 2 smaller groups not listed.' })).toBeInTheDocument();
    await userEvent.tab();
    const tooltip = await screen.findByRole('tooltip');
    expect([...tooltip.querySelectorAll('p')].map((line) => line.textContent)).toEqual(['Totals are incomplete.', '2 smaller groups not listed.']);
  });

  it('takes the danger colour when asked', () => {
    render(<WarnGlyph text="Above target" tone="danger" />);
    expect(screen.getByRole('button', { name: 'Above target' })).toHaveClass('text-status-danger-fg');
  });
});
