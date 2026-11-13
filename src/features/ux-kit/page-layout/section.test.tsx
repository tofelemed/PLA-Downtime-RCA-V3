import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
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
});
