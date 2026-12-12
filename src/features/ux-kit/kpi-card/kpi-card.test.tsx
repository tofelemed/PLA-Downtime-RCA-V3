import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { EntityIcon } from '@/lib/icons';
import { KpiCard } from './kpi-card';

const renderCard = (props: Partial<Parameters<typeof KpiCard>[0]> = {}) =>
  render(
    <MemoryRouter>
      <KpiCard label="Below plan" value="420 t" to="/pla-analytics/statement" icon={EntityIcon.downtime} caption="Planned output that was not produced · 300 t explained by causes" testId="card" {...props} />
    </MemoryRouter>,
  );

describe('KpiCard (owner P01, 12 Dec 2026: label, icon and value only; the rest on hover)', () => {
  it('is one link to the rows behind the figure, holding only the label and the value as text', () => {
    renderCard();
    const card = screen.getByTestId('card');
    expect(card.tagName).toBe('A');
    expect(card).toHaveAttribute('href', '/pla-analytics/statement');
    expect(screen.getByTestId('kpi-card-value')).toHaveTextContent('420 t');
    expect(screen.queryByRole('link', { name: /per day/i })).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('puts the meaning and supporting figures in the hover line, which describes the link', () => {
    renderCard();
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Planned output that was not produced · 300 t explained by causes');
    expect(tip).toHaveClass('opacity-0', 'group-hover:opacity-100', 'group-focus-visible:opacity-100');
    expect(screen.getByTestId('card')).toHaveAttribute('aria-describedby', tip.id);
  });

  it('shows "—" for a missing figure', () => {
    renderCard({ value: null });
    expect(screen.getByTestId('kpi-card-value')).toHaveTextContent('—');
  });

  it('a server-flagged problem gets the danger edge, a glyph after the label and its word first in the hover line', () => {
    renderCard({ alert: 'Above target' });
    expect(screen.getByTestId('card').className).toContain('shadow-[inset_3px_0_0_var(--traverse-status-danger-fg)]');
    expect(screen.getByTestId('kpi-card-alert')).toBeInTheDocument();
    expect(screen.getByRole('tooltip').textContent).toMatch(/^Above target · /);
  });
});
