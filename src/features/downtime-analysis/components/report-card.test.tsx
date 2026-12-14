import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { ReportCard } from './report-card';

const QUERY = { isLoading: false, isError: false, isSuccess: true, error: null, refetch: () => undefined };
const HELP: CardHelpContent = { sections: [{ heading: 'What it shows', text: 'Stop time per reason.' }] };
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

/** Owner 14 Dec 2026: every Downtime card has the PLA slim head; the "?" and the "!" at its right end, never after the title. */
describe('Downtime ReportCard head', () => {
  it('hides the title from sight only; the status and the filters at the start, the "?", the "!" then the actions at the end', () => {
    render(
      <ReportCard
        title="Downtime by reason"
        titleHidden
        testId="any"
        query={QUERY}
        help={HELP}
        status={<span data-testid="status-badge">Provisional</span>}
        filters={<select aria-label="Figure" />}
        notices={['Totals are incomplete.']}
        actions={<button type="button">Load more</button>}
      >
        <p>Figures</p>
      </ReportCard>,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Downtime by reason' })).toHaveClass('sr-only');
    expect(screen.getByRole('region', { name: 'Downtime by reason' })).toContainElement(screen.getByText('Figures'));
    const start = screen.getByTestId('card-head-start');
    const end = screen.getByTestId('card-head-end');
    expect(start).toContainElement(screen.getByTestId('status-badge'));
    expect(start).toContainElement(screen.getByRole('combobox', { name: 'Figure' }));
    const help = within(end).getByRole('button', { name: 'About this card: Downtime by reason' });
    const glyph = within(end).getByTestId('any-notices');
    expect(follows(help, glyph) && follows(glyph, within(end).getByRole('button', { name: 'Load more' }))).toBe(true);
  });

  it('a hidden title with nothing else draws no head row; the figures keep the card’s own empty message', () => {
    render(
      <ReportCard title="By asset" titleHidden testId="any" query={QUERY} isEmpty emptyText="No asset downtime in this window.">
        <p>Figures</p>
      </ReportCard>,
    );
    expect(screen.queryByTestId('card-head')).toBeNull();
    expect(screen.getByTestId('card-empty')).toHaveTextContent('No asset downtime in this window.');
  });
});
