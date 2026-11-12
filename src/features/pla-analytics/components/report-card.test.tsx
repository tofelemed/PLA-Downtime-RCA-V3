import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReportLookContext } from '@/features/ux-kit/report-look/use-report-look';
import { ReportCard } from './report-card';

describe('ReportCard help (owner D10)', () => {
  it('puts one help button at the end of the header and no "?" beside the title', () => {
    render(
      <ReportCard title="Total" testId="card" help={{ sections: [{ heading: 'What it shows', text: 'The statement.' }] }} actions={<button type="button">Export</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    const card = screen.getByTestId('card');
    const buttons = within(card).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(buttons).toEqual(['Export', 'About this card: Total']);
    expect(within(card).queryByRole('button', { name: 'About Total' })).not.toBeInTheDocument();
  });

  it('keeps the title toggletip for cards that have not moved to card help yet', () => {
    render(
      <ReportCard title="Per day" info="One row per day.">
        <p>rows</p>
      </ReportCard>,
    );
    expect(screen.getByRole('button', { name: 'About Per day' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /About this card/ })).not.toBeInTheDocument();
  });
});

/** UI review X4 (owner D15/D16, D10): the help button stays at the card's top right, on the title's line, at every width. */
describe('ReportCard header at every width (UI review X4)', () => {
  const help = { sections: [{ heading: 'What it shows', text: 'The statement.' }] };

  it('the title group shrinks and wraps; the help button is the last element of the header and never wraps under the title', () => {
    render(
      <ReportCard title="Unaccounted loss by period of the window" testId="card" help={help} badge={<span>Closes to actual</span>} provisional actions={<button type="button">Export</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    const card = screen.getByTestId('card');
    const header = card.firstElementChild as HTMLElement;
    expect(header).toHaveClass('flex', 'items-start');
    expect(header).not.toHaveClass('flex-wrap');
    const helpButton = within(card).getByRole('button', { name: /^About this card: / });
    expect(header.lastElementChild).toBe(helpButton);
    expect(helpButton).toHaveClass('shrink-0');
    const titleArea = header.firstElementChild as HTMLElement;
    expect(titleArea).toHaveClass('min-w-0', 'flex-1', 'flex-wrap');
    expect(titleArea).toContainElement(within(card).getByRole('heading', { level: 2 }));
    expect(titleArea).toContainElement(within(card).getByRole('button', { name: 'Export' }));
  });

  it('with the title for screen readers only, the badges move into the right-hand cluster before the actions', () => {
    render(
      <ReportLookContext.Provider value={{ provisional: true }}>
        <ReportCard title="Status counts" titleHidden testId="card" help={help} badge={<span data-testid="own-badge">Closes</span>} provisional actions={<a href="/periods">Periods</a>}>
          <p>figures</p>
        </ReportCard>
      </ReportLookContext.Provider>,
    );
    const actions = within(screen.getByTestId('card')).getByTestId('card-actions');
    expect(actions).toContainElement(screen.getByTestId('own-badge'));
    expect(actions).toContainElement(screen.getByTestId('provisional-mark'));
    expect(screen.getByTestId('provisional-mark').compareDocumentPosition(screen.getByRole('link', { name: 'Periods' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('with a visible title the badges stay beside it', () => {
    render(
      <ReportCard title="Total" testId="card" help={help} badge={<span data-testid="own-badge">Closes</span>} actions={<button type="button">Export</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    expect(screen.getByTestId('own-badge').parentElement).toBe(within(screen.getByTestId('card')).getByRole('heading', { level: 2 }).parentElement);
  });
});
