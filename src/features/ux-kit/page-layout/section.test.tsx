import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DataTable } from '../data-table';
import { Section } from './section';

const HELP = { title: 'About the actuals', sections: [{ heading: 'What it shows', text: 'Where the actuals come from.' }] };

const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('Section help (owner D10; place and glyph owner 9 Dec 2026)', () => {
  it('with help: one "?" right after the title, before the actions; it opens the card’s dialog', async () => {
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

  it('the "?" sits on the title’s line, joined to its last word so it never wraps alone; the heading keeps its own name', () => {
    render(
      <Section title="Product dispositions" headingLevel={3} actions={<button type="button">Record disposition</button>} help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const heading = screen.getByRole('heading', { name: 'Product dispositions' });
    const help = screen.getByRole('button', { name: 'About this card: Product dispositions' });
    const tail = screen.getByTestId('title-help');
    expect(heading).toHaveClass('inline');
    expect(heading.nextElementSibling).toBe(tail);
    expect(tail).toHaveClass('whitespace-nowrap', "before:content-['\\2060']");
    expect(tail).toContainElement(help);
    const wrapping = screen.getByTestId('section-head').firstElementChild as HTMLElement;
    expect(wrapping).toHaveClass('min-w-0', 'flex-1', 'flex-wrap', 'justify-between');
    expect(wrapping.lastElementChild).toContainElement(screen.getByRole('button', { name: 'Record disposition' }));
  });

  it('the "?" is a plain ring: no border or fill on the button, a 40 px hit area with negative margins', () => {
    render(
      <Section title="Actuals" help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const help = screen.getByRole('button', { name: 'About this card: Actuals' });
    expect(help).toHaveClass('border-0', 'bg-transparent', 'h-10', 'w-10', '-m-3');
    expect(help.firstElementChild).toHaveClass('h-3.5', 'w-3.5', 'rounded-full', 'border', 'border-border', 'font-normal', "before:content-['?']");
    expect(help).toHaveTextContent('');
  });

  it('opt-in actionsBesideHelp (UI review 53.5): the actions never leave the title line; only the title (with its "?") wraps', () => {
    render(
      <Section framed title="Valuation rates" actions={<button type="button">Add valuation rate</button>} help={HELP} actionsBesideHelp>
        <p>Body</p>
      </Section>,
    );
    const head = screen.getByTestId('section-head');
    const help = screen.getByRole('button', { name: 'About this card: Valuation rates' });
    const actions = screen.getByRole('button', { name: 'Add valuation rate' }).parentElement as HTMLElement;
    expect(head.lastElementChild).toBe(actions);
    expect(actions).toHaveClass('shrink-0');
    expect(actions).not.toHaveClass('flex-wrap');
    const title = head.firstElementChild as HTMLElement;
    expect(title).toHaveClass('min-w-0', 'flex-1');
    expect(title).toContainElement(screen.getByRole('heading', { name: 'Valuation rates' }));
    expect(title).toContainElement(help);
    expect(title).not.toContainElement(actions);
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

  it('with actions: the head row stays for them, and the "?" closes it', () => {
    render(
      <Section framed titleHidden title="Products" actions={<button type="button">Add product</button>} help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const head = screen.getByTestId('section-head');
    const help = screen.getByRole('button', { name: 'About this card: Products' });
    expect(head.lastElementChild).toContainElement(help);
    expect(follows(screen.getByRole('button', { name: 'Add product' }), help)).toBe(true);
    expect(screen.queryByTestId('corner-help')).toBeNull();
  });
});

describe('Section framed (UI review X20, 10.4)', () => {
  it('renders the PLA report card (P01 CPA card: 12 px radius, 15 px bold title): frame, the h3 with its "?", then its badge and the actions inside it', () => {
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
    expect(follows(heading, help)).toBe(true);
    expect(follows(help, screen.getByTestId('badge'))).toBe(true);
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
