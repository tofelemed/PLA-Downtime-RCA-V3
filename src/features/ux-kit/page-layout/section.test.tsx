import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DataTable } from '../data-table';
import { Section } from './section';

const HELP = { title: 'About the actuals', sections: [{ heading: 'What it shows', text: 'Where the actuals come from.' }] };

const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('Section help (owner D10; glyph owner 9 Dec 2026, place owner 14 Dec 2026)', () => {
  it('with help: one "?" at the right end of the head, before the actions; it opens the card’s dialog', async () => {
    render(
      <Section title="Actuals" headingLevel={3} actions={<button type="button">Propose</button>} help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const section = screen.getByRole('region', { name: 'Actuals' });
    const help = within(section).getByRole('button', { name: 'About this card: Actuals' });
    const action = within(section).getByRole('button', { name: 'Propose' });
    expect(follows(screen.getByRole('heading', { name: 'Actuals' }), help)).toBe(true);
    expect(follows(help, action)).toBe(true);
    expect(within(section).getAllByRole('button', { name: /^About this card/ })).toHaveLength(1);
    await userEvent.click(help);
    expect(screen.getByRole('dialog', { name: 'About the actuals' })).toHaveTextContent('Where the actuals come from.');
  });

  it('without help: no help button, the head as before', () => {
    render(
      <Section title="Actuals" headingLevel={3}>
        <p>Body</p>
      </Section>,
    );
    expect(screen.queryByRole('button', { name: /About this card/ })).toBeNull();
  });

  it('[title][badges][filters] ……… [?][!][actions]: nothing trails the title; the end group is pushed to the right edge', () => {
    render(
      <Section
        framed
        title="Product dispositions"
        headingLevel={3}
        titleAside={<span data-testid="badge">Pending</span>}
        filters={<select aria-label="Status" />}
        notices={<button type="button">Warning</button>}
        actions={<button type="button">Record disposition</button>}
        help={HELP}
      >
        <p>Body</p>
      </Section>,
    );
    const head = screen.getByTestId('section-head');
    const heading = screen.getByRole('heading', { name: 'Product dispositions' });
    expect(heading).not.toHaveClass('inline');
    expect(screen.queryByTestId('title-help')).toBeNull();
    const start = head.firstElementChild as HTMLElement;
    expect(start).toContainElement(screen.getByTestId('badge'));
    expect(within(start).getByTestId('section-filters')).toContainElement(screen.getByRole('combobox', { name: 'Status' }));
    const end = screen.getByTestId('section-head-end');
    expect(head.lastElementChild).toBe(end);
    expect(end).toHaveClass('ms-auto');
    const parts = [
      within(end).getByRole('button', { name: 'About this card: Product dispositions' }),
      within(within(end).getByTestId('section-notices')).getByRole('button', { name: 'Warning' }),
      within(end).getByRole('button', { name: 'Record disposition' }),
    ];
    expect(follows(parts[0], parts[1]) && follows(parts[1], parts[2])).toBe(true);
  });

  it('the "?" is a plain 16 px ring: no border or fill on the button, a 24 px hit area (owner 14 Dec 2026)', () => {
    render(
      <Section title="Actuals" help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const help = screen.getByRole('button', { name: 'About this card: Actuals' });
    expect(help).toHaveClass('border-0', 'bg-transparent', 'h-4', 'w-4', 'before:-inset-1');
    expect(help.firstElementChild).toHaveClass('h-4', 'w-4', 'rounded-full', 'border', 'border-border', 'font-normal', "before:content-['?']");
    expect(help).toHaveTextContent('');
  });

  it('opt-in actionsBesideHelp (UI review 53.5): the "?" and the actions never leave the title line; only the title wraps', () => {
    render(
      <Section framed title="Valuation rates" actions={<button type="button">Add valuation rate</button>} help={HELP} actionsBesideHelp>
        <p>Body</p>
      </Section>,
    );
    const head = screen.getByTestId('section-head');
    const help = screen.getByRole('button', { name: 'About this card: Valuation rates' });
    const end = screen.getByRole('button', { name: 'Add valuation rate' }).parentElement as HTMLElement;
    expect(head.lastElementChild).toBe(end);
    expect(end).toHaveClass('shrink-0');
    expect(end).not.toHaveClass('flex-wrap');
    expect(end).toContainElement(help);
    const title = head.firstElementChild as HTMLElement;
    expect(title).toHaveClass('min-w-0', 'flex-1');
    expect(title).toContainElement(screen.getByRole('heading', { name: 'Valuation rates' }));
    expect(title).not.toContainElement(end);
  });
});

describe('Section with a hidden title (UI review cross-app 4: no head row that holds only the "?")', () => {
  it('framed, no actions: no head row; the heading for screen readers and the "?" in the frame’s top-right corner', () => {
    render(
      <Section framed titleHidden title="Stop records" help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const card = screen.getByRole('region', { name: 'Stop records' });
    expect(within(card).queryByTestId('section-head')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Stop records' })).toHaveClass('sr-only');
    const corner = within(card).getByTestId('corner-help');
    expect(corner).toHaveClass('absolute', 'right-1', 'top-1');
    expect(corner).toContainElement(within(card).getByRole('button', { name: 'About this card: Stop records' }));
    expect(card).toHaveClass('relative', 'pt-6', 'p-4');
    expect(follows(corner, within(card).getByText('Body'))).toBe(true);
  });

  it('framed, no help: no head row and no extra padding', () => {
    render(
      <Section framed titleHidden title="Notice">
        <p>Body</p>
      </Section>,
    );
    const card = screen.getByRole('region', { name: 'Notice' });
    expect(within(card).queryByTestId('section-head')).toBeNull();
    expect(within(card).queryByTestId('corner-help')).toBeNull();
    expect(card).not.toHaveClass('pt-6');
  });

  it('unframed: no padding to hold it, so the "?" takes a 16 px line of its own at the right', () => {
    render(
      <Section titleHidden title="Plain" help={HELP}>
        <p>Body</p>
      </Section>,
    );
    expect(screen.getByTestId('corner-help')).toHaveClass('flex', 'justify-end');
    expect(screen.queryByTestId('section-head')).toBeNull();
  });

  it('with actions: the head row stays for them, the "?" before them at the right end', () => {
    render(
      <Section framed titleHidden title="Products" actions={<button type="button">Add product</button>} help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const head = screen.getByTestId('section-head');
    const help = screen.getByRole('button', { name: 'About this card: Products' });
    expect(head.lastElementChild).toContainElement(help);
    expect(follows(help, screen.getByRole('button', { name: 'Add product' }))).toBe(true);
    expect(screen.queryByTestId('corner-help')).toBeNull();
  });

  it('framed, a "!" and no actions: the "?" and the "!" share the corner', () => {
    render(
      <Section framed titleHidden title="Stop records" help={HELP} notices={<button type="button">Warning</button>}>
        <p>Body</p>
      </Section>,
    );
    const corner = screen.getByTestId('corner-help');
    expect(follows(within(corner).getByRole('button', { name: 'About this card: Stop records' }), within(corner).getByRole('button', { name: 'Warning' }))).toBe(true);
    expect(screen.getByRole('region', { name: 'Stop records' })).toHaveClass('pt-6');
  });
});

describe('Section framed (UI review X20, 10.4)', () => {
  it('renders the PLA report card (P01 CPA card: 12 px radius, 15 px bold title): frame, the h3 and its badge, the "?" and the actions at the end', () => {
    render(
      <Section framed title="Approval" headingLevel={3} titleAside={<span data-testid="badge">Approved</span>} actions={<button type="button">Reopen</button>} help={HELP} attributes={{ 'data-testid': 'approval-card', 'data-state': 'approved' }}>
        <p>Body</p>
      </Section>,
    );
    const card = screen.getByRole('region', { name: 'Approval' });
    expect(card).toHaveClass('rounded-xl', 'border', 'bg-card', 'p-4');
    expect(card).toHaveAttribute('data-testid', 'approval-card');
    expect(card).toHaveAttribute('data-state', 'approved');
    const heading = within(card).getByRole('heading', { level: 3, name: 'Approval' });
    expect(heading).toHaveClass('text-[15px]', 'font-bold');
    const head = within(card).getByTestId('section-head');
    const help = within(card).getByRole('button', { name: 'About this card: Approval' });
    expect(head).toContainElement(screen.getByTestId('badge'));
    expect(head).toContainElement(help);
    expect(follows(heading, screen.getByTestId('badge'))).toBe(true);
    expect(follows(screen.getByTestId('badge'), help)).toBe(true);
    expect(follows(help, screen.getByRole('button', { name: 'Reopen' }))).toBe(true);
    expect(within(card).getByText('Body')).toBeInTheDocument();
  });

  it('gives its tables the report look: a table without rows says its own empty line, no generic “No data”', () => {
    render(
      <Section framed title="Revision history" headingLevel={3}>
        <DataTable caption="Revision history" columns={[{ id: 'a', header: 'When', cell: () => 'x' }]} rows={[]} getRowKey={() => 'k'} empty={{ text: 'No workflow actions yet.' }} />
      </Section>,
    );
    expect(screen.getByText('No workflow actions yet.')).toBeInTheDocument();
    expect(screen.queryByText('No data')).toBeNull();
  });

  it('unframed callers are unchanged: no frame, the large title, no head row of the help geometry', () => {
    render(
      <Section title="Details">
        <p>Body</p>
      </Section>,
    );
    const section = screen.getByRole('region', { name: 'Details' });
    expect(section).not.toHaveClass('border');
    expect(screen.getByRole('heading', { level: 2, name: 'Details' })).toHaveClass('text-lg');
    expect(screen.queryByTestId('section-head')).toBeNull();
  });
});
