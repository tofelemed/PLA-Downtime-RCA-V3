import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { CaseCard } from './case-card';

/** One help eyebrow on every card of the investigation workspace: the page's own name (page 19 close). */
describe('CaseCard help eyebrow', () => {
  it('a card help without an eyebrow, or with another one, reads "Investigation"', () => {
    render(
      <>
        <CaseCard title="Team" help={{ title: 'About the team', sections: [{ heading: 'What it shows', text: 'Lead and members.' }] }}>
          <p>body</p>
        </CaseCard>
        <CaseCard title="Evidence" help={{ eyebrow: 'Asset reliability', title: 'About evidence', sections: [{ heading: 'What it shows', text: 'Items.' }] }}>
          <p>body</p>
        </CaseCard>
      </>,
    );
    for (const card of ['Team', 'Evidence']) {
      fireEvent.click(screen.getByRole('button', { name: `About this card: ${card}` }));
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByText('Investigation')).toBeInTheDocument();
      expect(within(dialog).queryByText('Asset reliability')).toBeNull();
      fireEvent.keyDown(dialog, { key: 'Escape' });
    }
  });
});
