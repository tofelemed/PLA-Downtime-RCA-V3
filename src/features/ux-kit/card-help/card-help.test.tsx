import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CardHelp } from './card-help';
import type { CardHelpContent } from './help-content';

const CONTENT: CardHelpContent = {
  eyebrow: 'Accounting statement',
  title: 'About the total',
  sections: [
    { heading: 'What it shows', text: 'The production accounting of the selected units and dates.' },
    { heading: 'How the figures fit together', lines: ['Planned 10 − actual good 8 = shortfall 2 t'] },
    {
      heading: 'Figures',
      terms: [
        { term: 'Planned production', text: 'What the plan expected.' },
        { term: 'Unaccounted loss', text: 'Shortfall nobody has explained yet.' },
      ],
    },
  ],
};

describe('CardHelp (owner D10: one help button per card, a dialog with all its help)', () => {
  it('is one plain "?" ring named after its card, with no dialog until it is pressed', () => {
    render(<CardHelp cardTitle="Total" content={CONTENT} />);
    const button = screen.getByRole('button', { name: 'About this card: Total' });
    expect(button).toHaveClass('border-0', 'bg-transparent', 'focus-visible:outline-none');
    expect(button.firstElementChild).toHaveClass('group-focus-visible:ring-2', 'group-hover:text-primary', 'group-hover:border-primary');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('the ring and "?" turn to the action colour while its dialog is open', async () => {
    render(<CardHelp cardTitle="Total" content={CONTENT} />);
    const button = screen.getByRole('button', { name: 'About this card: Total' });
    expect(button.firstElementChild).not.toHaveClass('text-primary');
    await userEvent.click(button);
    expect(button.firstElementChild).toHaveClass('border-primary', 'text-primary');
  });

  it('opens a dialog with the eyebrow, the title, every section and the figure meanings as a definition list', async () => {
    render(<CardHelp cardTitle="Total" content={CONTENT} />);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Total' }));
    const dialog = screen.getByRole('dialog', { name: 'About the total' });
    expect(within(dialog).getByText('Accounting statement')).toBeInTheDocument();
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['What it shows', 'How the figures fit together', 'Figures']);
    expect(within(dialog).getByText('Planned 10 − actual good 8 = shortfall 2 t')).toBeInTheDocument();
    const terms = within(dialog).getAllByRole('term').map((t) => t.textContent);
    expect(terms).toEqual(['Planned production', 'Unaccounted loss']);
    expect(within(dialog).getAllByRole('definition')[1]).toHaveTextContent('Shortfall nobody has explained yet.');
  });

  it('names the dialog "About <card>" when the content gives no title, and closes with Escape and with Close', async () => {
    render(<CardHelp cardTitle="Per day" content={{ sections: [{ heading: 'What it shows', text: 'One row per day.' }] }} />);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Per day' }));
    expect(screen.getByRole('dialog', { name: 'About Per day' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Per day' }));
    const footer = screen.getAllByRole('button', { name: 'Close' }).find((b) => b.textContent === 'Close');
    await userEvent.click(footer as HTMLElement);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('the body scrolls while the title and Close stay in view (UI review X7 a)', async () => {
    render(<CardHelp cardTitle="Total" content={CONTENT} />);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Total' }));
    const dialog = screen.getByRole('dialog', { name: 'About the total' });
    const body = within(dialog).getByTestId('card-help-body');
    expect(body).toHaveClass('overflow-y-auto', 'min-h-0');
    expect(dialog).toHaveClass('flex', 'flex-col', 'overflow-hidden');
    const close = within(dialog).getAllByRole('button', { name: 'Close' }).find((b) => b.textContent === 'Close') as HTMLElement;
    expect(body).not.toContainElement(close);
    expect(body).not.toContainElement(within(dialog).getByRole('heading', { level: 2, name: 'About the total' }));
    expect(body).toHaveTextContent('What it shows');
  });

  it('shows no eyebrow when it repeats the card or the dialog title (UI review X7 b, 5.5)', async () => {
    const { unmount } = render(<CardHelp cardTitle="OEE · scheduled time" content={{ ...CONTENT, eyebrow: 'OEE', title: 'About OEE' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: OEE · scheduled time' }));
    expect(within(screen.getByRole('dialog', { name: 'About OEE' })).queryByText('OEE')).toBeNull();
    unmount();
    render(<CardHelp cardTitle="Capacity gap" content={{ ...CONTENT, eyebrow: 'Capacity gap', title: 'About the capacity gap' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Capacity gap' }));
    expect(within(screen.getByRole('dialog', { name: 'About the capacity gap' })).queryByText('Capacity gap')).toBeNull();
  });

  it('renders nothing when there is no help to show', () => {
    const { container } = render(<CardHelp cardTitle="Total" content={{ sections: [] }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
