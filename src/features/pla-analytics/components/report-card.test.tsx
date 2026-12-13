import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReportLookContext } from '@/features/ux-kit/report-look/use-report-look';
import { ReportCard } from './report-card';

const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('ReportCard help (owner D10; place owner 9 Dec 2026)', () => {
  it('puts the one help "?" right after the title, before the actions, and no second "?"', () => {
    render(
      <ReportCard title="Total" testId="card" help={{ sections: [{ heading: 'What it shows', text: 'The statement.' }] }} actions={<button type="button">Export</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    const card = screen.getByTestId('card');
    const buttons = within(card).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(buttons).toEqual(['About this card: Total', 'Export']);
    expect(within(card).queryByRole('button', { name: 'About Total' })).not.toBeInTheDocument();
  });

  it('keeps the title toggletip for cards that have not moved to card help yet, after the title', () => {
    render(
      <ReportCard title="Per day" info="One row per day.">
        <p>rows</p>
      </ReportCard>,
    );
    const info = screen.getByRole('button', { name: 'About Per day' });
    expect(screen.getByTestId('title-help')).toContainElement(info);
    expect(screen.queryByRole('button', { name: /About this card/ })).not.toBeInTheDocument();
  });
});

/** UI review X4 (owner D15/D16, D10): the help stays on the title's line at every width. */
describe('ReportCard header at every width (UI review X4)', () => {
  const help = { sections: [{ heading: 'What it shows', text: 'The statement.' }] };

  it('the title group shrinks and wraps; the "?" is joined to the title’s last word, so it never wraps alone', () => {
    render(
      <ReportCard title="Unaccounted loss by period of the window" testId="card" help={help} badge={<span>Closes to actual</span>} provisional actions={<button type="button">Export</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    const card = screen.getByTestId('card');
    const header = card.firstElementChild as HTMLElement;
    expect(header).toHaveClass('flex', 'items-start');
    const titleArea = header.firstElementChild as HTMLElement;
    expect(titleArea).toHaveClass('min-w-0', 'flex-1', 'flex-wrap');
    const heading = within(card).getByRole('heading', { level: 2 });
    expect(heading).toHaveClass('inline');
    const tail = within(card).getByTestId('title-help');
    expect(heading.nextElementSibling).toBe(tail);
    expect(tail).toHaveClass('whitespace-nowrap');
    expect(tail).toContainElement(within(card).getByRole('button', { name: /^About this card: / }));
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
    expect(follows(screen.getByTestId('provisional-mark'), screen.getByRole('link', { name: 'Periods' }))).toBe(true);
    expect(follows(screen.getByRole('link', { name: 'Periods' }), screen.getByRole('button', { name: 'About this card: Status counts' }))).toBe(true);
  });

  it('with a visible title the badges stay beside it', () => {
    render(
      <ReportCard title="Total" testId="card" help={help} badge={<span data-testid="own-badge">Closes</span>} actions={<button type="button">Export</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    const titleLine = within(screen.getByTestId('card')).getByTestId('title-help').parentElement as HTMLElement;
    expect(screen.getByTestId('own-badge').parentElement).toBe(titleLine.parentElement);
  });
});

describe('ReportCard with a hidden title and no actions (UI review cross-app 4)', () => {
  const help = { sections: [{ heading: 'What it shows', text: 'The statement.' }] };

  it('no head row: the "?" sits in the top-right corner inside the padding, the heading stays for screen readers', () => {
    render(
      <ReportCard title="Loss events" titleHidden testId="card" help={help}>
        <p>figures</p>
      </ReportCard>,
    );
    const card = screen.getByTestId('card');
    expect(within(card).queryByTestId('card-actions')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Loss events' })).toHaveClass('sr-only');
    expect(screen.getByRole('region', { name: 'Loss events' })).toBe(card);
    expect(within(card).getByTestId('corner-help')).toHaveClass('absolute', 'right-1', 'top-1');
    expect(card).toHaveClass('relative', 'pt-6');
  });

  it('a Provisional badge joins the "?" in the corner, with room for it above the content', () => {
    render(
      <ReportLookContext.Provider value={{ provisional: true }}>
        <ReportCard title="Loss events" titleHidden testId="card" help={help} provisional>
          <p>figures</p>
        </ReportCard>
      </ReportLookContext.Provider>,
    );
    const corner = within(screen.getByTestId('card')).getByTestId('corner-help');
    expect(corner).toContainElement(screen.getByTestId('provisional-mark'));
    expect(follows(screen.getByTestId('provisional-mark'), screen.getByRole('button', { name: 'About this card: Loss events' }))).toBe(true);
    expect(screen.getByTestId('card')).toHaveClass('pt-7');
  });
});

describe('ReportCard "!" glyphs (owner P01 D4)', () => {
  const help = { sections: [{ heading: 'Formula', lines: ['a = b'] }] };

  it('sit right after the title and its "?", 8 px apart, in the 15 px bold title of the one card look', () => {
    render(
      <ReportCard title="Total" testId="card" help={help} titleAside={<button type="button">Warning</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    const card = screen.getByTestId('card');
    expect(card).toHaveClass('rounded-xl');
    expect(within(card).getByRole('heading', { level: 2 })).toHaveClass('text-[15px]', 'font-bold');
    const aside = within(card).getByTestId('card-title-aside');
    expect(aside).toHaveClass('ms-2', 'gap-2');
    expect(within(card).getByTestId('title-help')).toContainElement(aside);
    expect(follows(within(card).getByRole('button', { name: 'About this card: Total' }), within(aside).getByRole('button', { name: 'Warning' }))).toBe(true);
  });

  it('without a "?" the glyphs follow the title directly', () => {
    render(
      <ReportCard title="Total" testId="card" titleAside={<button type="button">Warning</button>}>
        <p>figures</p>
      </ReportCard>,
    );
    expect(within(screen.getByTestId('card')).getByTestId('card-title-aside')).not.toHaveClass('ms-2');
  });
});

describe('ReportCard slim head (splitHead, owner 13 Dec 2026, round 2)', () => {
  const help = { sections: [{ heading: 'Formula', lines: ['a = b'] }] };

  it('a hidden title: Provisional at the start edge, the "?" then the one "!" at the end', () => {
    render(
      <ReportLookContext.Provider value={{ provisional: true }}>
        <ReportCard title="Lost quantity by reason" titleHidden splitHead testId="card" help={help} provisional titleAside={<button type="button">Warning</button>}>
          <p>figures</p>
        </ReportCard>
      </ReportLookContext.Provider>,
    );
    const head = within(screen.getByTestId('card')).getByTestId('card-head');
    const end = within(head).getByTestId('card-head-end');
    expect(end).toHaveClass('ms-auto');
    expect(end).not.toContainElement(screen.getByTestId('provisional-mark'));
    expect(follows(screen.getByTestId('provisional-mark'), within(end).getByRole('button', { name: 'About this card: Lost quantity by reason' }))).toBe(true);
    expect(follows(within(end).getByRole('button', { name: /^About this card/ }), within(end).getByRole('button', { name: 'Warning' }))).toBe(true);
    expect(screen.queryByTestId('corner-help')).toBeNull();
  });

  it('a visible title keeps Provisional beside it; a hidden title with nothing else draws no head row at all', () => {
    const { unmount } = render(
      <ReportLookContext.Provider value={{ provisional: true }}>
        <ReportCard title="By reason" splitHead testId="card" help={help} provisional>
          <p>figures</p>
        </ReportCard>
      </ReportLookContext.Provider>,
    );
    const heading = screen.getByRole('heading', { level: 2, name: 'By reason' });
    expect(follows(heading, screen.getByTestId('provisional-mark')) && follows(screen.getByTestId('provisional-mark'), screen.getByRole('button', { name: /^About this card/ }))).toBe(true);
    expect(screen.getByTestId('card-head-end')).toContainElement(screen.getByRole('button', { name: /^About this card/ }));
    unmount();
    render(
      <ReportCard title="Loss events" titleHidden splitHead testId="card">
        <p>rows</p>
      </ReportCard>,
    );
    expect(screen.queryByTestId('card-head')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Loss events' })).toHaveClass('sr-only');
  });
});
