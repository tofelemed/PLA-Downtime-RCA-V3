import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DataTable } from '../data-table';
import { Section } from './section';

const HELP = { title: 'About the actuals', sections: [{ heading: 'What it shows', text: 'Where the actuals come from.' }] };

describe('Section help (owner D10; page 10)', () => {
  it('with help: one help button at the head’s end, after the actions; it opens the card’s dialog', async () => {
    render(
      <Section title="Actuals" headingLevel={3} actions={<button type="button">Propose</button>} help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const section = screen.getByRole('region', { name: 'Actuals' });
    const help = within(section).getByRole('button', { name: 'About this card: Actuals' });
    const action = within(section).getByRole('button', { name: 'Propose' });
    expect(action.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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

  it('UI review 10.13 (X4): the help is the head row’s last child, outside the wrapping group of the title and actions', () => {
    render(
      <Section title="Product dispositions" headingLevel={3} actions={<button type="button">Record disposition</button>} help={HELP}>
        <p>Body</p>
      </Section>,
    );
    const help = screen.getByRole('button', { name: 'About this card: Product dispositions' });
    const head = screen.getByTestId('section-head');
    expect(head.lastElementChild).toBe(help);
    expect(help).toHaveClass('shrink-0');
    const wrapping = head.firstElementChild as HTMLElement;
    expect(wrapping).toHaveClass('min-w-0', 'flex-1', 'flex-wrap');
    expect(wrapping).toContainElement(screen.getByRole('heading', { name: 'Product dispositions' }));
    expect(wrapping).toContainElement(screen.getByRole('button', { name: 'Record disposition' }));
    expect(wrapping).not.toContainElement(help);
  });

  it('opt-in actionsBesideHelp (UI review 53.5): the actions and the help stay together on the title line; only the title wraps', () => {
    render(
      <Section framed title="Valuation rates" actions={<button type="button">Add valuation rate</button>} help={HELP} actionsBesideHelp>
        <p>Body</p>
      </Section>,
    );
    const head = screen.getByTestId('section-head');
    const help = screen.getByRole('button', { name: 'About this card: Valuation rates' });
    const actions = screen.getByRole('button', { name: 'Add valuation rate' }).parentElement as HTMLElement;
    expect(head.lastElementChild).toBe(help);
    expect(help.previousElementSibling).toBe(actions);
    expect(actions).toHaveClass('shrink-0');
    expect(actions).not.toHaveClass('flex-wrap');
    const title = head.firstElementChild as HTMLElement;
    expect(title).toHaveClass('min-w-0', 'flex-1');
    expect(title).toContainElement(screen.getByRole('heading', { name: 'Valuation rates' }));
    expect(title).not.toContainElement(actions);
  });
});

describe('Section framed (UI review X20, 10.4)', () => {
  it('renders the PLA report card: frame, the h3 and its badge, actions and the one help button inside it, help last', () => {
    render(
      <Section framed title="Approval" headingLevel={3} titleAside={<span data-testid="badge">Approved</span>} actions={<button type="button">Reopen</button>} help={HELP} attributes={{ 'data-testid': 'approval-card', 'data-state': 'approved' }}>
        <p>Body</p>
      </Section>,
    );
    const card = screen.getByRole('region', { name: 'Approval' });
    expect(card).toHaveClass('rounded-lg', 'border', 'bg-card', 'p-4');
    expect(card).toHaveAttribute('data-testid', 'approval-card');
    expect(card).toHaveAttribute('data-state', 'approved');
    const heading = within(card).getByRole('heading', { level: 3, name: 'Approval' });
    expect(heading).toHaveClass('text-base', 'font-semibold');
    const head = within(card).getByTestId('section-head');
    expect(head).toContainElement(screen.getByTestId('badge'));
    expect(head.lastElementChild).toBe(within(card).getByRole('button', { name: 'About this card: Approval' }));
    expect(heading.compareDocumentPosition(screen.getByTestId('badge')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
