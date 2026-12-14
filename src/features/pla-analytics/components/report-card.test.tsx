import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReportLookContext } from '@/features/ux-kit/report-look/use-report-look';
import { ReportCard } from './report-card';

const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const help = { sections: [{ heading: 'Formula', lines: ['a = b'] }] };

describe('ReportCard help (owner D10; place owner 14 Dec 2026)', () => {
  it('one "?" at the right end of the head, before the actions, and no second "?"', () => {
    render(
      <ReportCard title="Total" testId="card" help={{ sections: [{ heading: 'What it shows', text: 'The statement.' }] }} actions={<button type="button">Export</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    const card = screen.getByTestId('card');
    const buttons = within(card).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(buttons).toEqual(['About this card: Total', 'Export']);
    expect(within(card).getByTestId('card-head-end')).toContainElement(within(card).getByRole('button', { name: 'About this card: Total' }));
    expect(within(card).queryByTestId('title-help')).toBeNull();
  });

  it('keeps the toggletip for cards that have not moved to card help yet, at the right end too', () => {
    render(
      <ReportCard title="Per day" info="One row per day.">
        <p>rows</p>
      </ReportCard>,
    );
    expect(screen.getByTestId('card-head-end')).toContainElement(screen.getByRole('button', { name: 'About Per day' }));
    expect(screen.queryByRole('button', { name: /About this card/ })).not.toBeInTheDocument();
  });
});

/** Owner 14 Dec 2026: [title][badges][filters] ……… [?][!][actions] on every card head. */
describe('ReportCard head (owner 13–14 Dec 2026)', () => {
  it('the title, its badges and the filters at the start; the "?", the "!" then the actions at the end', () => {
    render(
      <ReportLookContext.Provider value={{ provisional: true }}>
        <ReportCard
          title="Unaccounted loss by period"
          testId="card"
          help={help}
          badge={<span data-testid="own-badge">Closes</span>}
          provisional
          basis={<span>Approved rates</span>}
          filters={<select aria-label="Figure" />}
          titleAside={<button type="button">Warning</button>}
          actions={<button type="button">Export</button>}
        >
          <p>figures</p>
        </ReportCard>
      </ReportLookContext.Provider>,
    );
    const card = screen.getByTestId('card');
    expect(card).toHaveClass('rounded-xl');
    const heading = within(card).getByRole('heading', { level: 2 });
    expect(heading).toHaveClass('text-[15px]', 'font-bold');
    const start = within(card).getByTestId('card-head-start');
    const end = within(card).getByTestId('card-head-end');
    expect(end).toHaveClass('ms-auto');
    const order = [heading, screen.getByTestId('own-badge'), screen.getByTestId('provisional-mark'), screen.getByTestId('card-basis'), screen.getByRole('combobox', { name: 'Figure' })];
    order.forEach((node) => expect(start).toContainElement(node));
    expect(order.every((node, index) => index === 0 || follows(order[index - 1], node))).toBe(true);
    const tail = [within(end).getByRole('button', { name: 'About this card: Unaccounted loss by period' }), within(end).getByRole('button', { name: 'Warning' }), within(end).getByRole('button', { name: 'Export' })];
    expect(follows(tail[0], tail[1]) && follows(tail[1], tail[2])).toBe(true);
    expect(within(end).getByTestId('card-title-aside')).toHaveClass('gap-2');
    expect(within(end).getByTestId('card-actions')).toContainElement(tail[2]);
  });

  it('a hidden title: Provisional at the start edge, the "?" then the one "!" at the end; no corner placement', () => {
    render(
      <ReportLookContext.Provider value={{ provisional: true }}>
        <ReportCard title="Lost quantity by reason" titleHidden testId="card" help={help} provisional titleAside={<button type="button">Warning</button>}>
          <p>figures</p>
        </ReportCard>
      </ReportLookContext.Provider>,
    );
    const head = within(screen.getByTestId('card')).getByTestId('card-head');
    const end = within(head).getByTestId('card-head-end');
    expect(screen.getByRole('heading', { name: 'Lost quantity by reason' })).toHaveClass('sr-only');
    expect(end).not.toContainElement(screen.getByTestId('provisional-mark'));
    expect(follows(screen.getByTestId('provisional-mark'), within(end).getByRole('button', { name: /^About this card/ }))).toBe(true);
    expect(follows(within(end).getByRole('button', { name: /^About this card/ }), within(end).getByRole('button', { name: 'Warning' }))).toBe(true);
    expect(screen.queryByTestId('corner-help')).toBeNull();
  });

  it('a hidden title with nothing else draws no head row at all; the region keeps its name', () => {
    render(
      <ReportCard title="Loss events" titleHidden testId="card">
        <p>rows</p>
      </ReportCard>,
    );
    expect(screen.queryByTestId('card-head')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Loss events' })).toHaveClass('sr-only');
    expect(screen.getByRole('region', { name: 'Loss events' })).toBe(screen.getByTestId('card'));
  });

  it('the accepted-and-ignored `splitHead` changes nothing', () => {
    render(
      <ReportCard title="By reason" splitHead testId="card" help={help}>
        <p>figures</p>
      </ReportCard>,
    );
    expect(screen.getByTestId('card-head-end')).toContainElement(screen.getByRole('button', { name: /^About this card/ }));
  });
});
