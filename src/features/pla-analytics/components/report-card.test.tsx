import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
