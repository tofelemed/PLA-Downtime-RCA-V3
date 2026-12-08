import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { LossAccountingStatement } from './loss-accounting-statement';

const statement = (patch: Partial<LossStatementView> = {}): LossStatementView =>
  ({
    uom: 't', planned: '1392', actual: '1252', shortfall: '140', availability: '121', performance: '4', quality: '15',
    transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0', unaccountedClassified: '0', grossAttributed: '140', recovery: '8', recoveryVerified: true,
    netAccounted: '132', toleranceAdjustment: '0', unaccounted: '8', revisionState: 'provisional', ...patch,
  }) as LossStatementView;

describe('shared loss accounting statement (owner D8 item 2, D10, D11-8)', () => {
  it('marker={false}: the host states the revision, so the card keeps its help without a marker (page 10 check)', () => {
    render(<LossAccountingStatement statement={statement()} marker={false} testId="s" />);
    const s = within(screen.getByTestId('s'));
    expect(s.queryByTestId('statement-marker')).toBeNull();
    expect(s.getByRole('button', { name: 'About this card: Accounting result' })).toBeInTheDocument();
  });

  it('stand-alone: one marker and one help button; the unit only in the heading; no "?" per row; no identity line on screen', () => {
    render(<LossAccountingStatement statement={statement()} title="Day accounting" testId="s" />);
    const s = within(screen.getByTestId('s'));
    expect(s.getAllByTestId('statement-marker')).toHaveLength(1);
    expect(s.getByRole('button', { name: 'About this card: Day accounting' })).toBeInTheDocument();
    expect(s.queryAllByRole('button', { name: /^About (?!this card)/ })).toHaveLength(0);
    expect(s.getByRole('columnheader', { name: 't' })).toBeInTheDocument();
    const availability = s.getAllByTestId('statement-row').find((r) => r.dataset.key === 'availability');
    // one quantity format, 2 decimals, on every host (period page, day statement, Event Hub, PLA pages; UI review 1.13)
    expect(availability).toHaveTextContent(/121\.00$/);
    expect(s.getAllByTestId('statement-row').find((r) => r.dataset.key === 'recovery')).toHaveTextContent(/−8\.00$/);
    expect(s.queryByTestId('statement-identity')).not.toBeInTheDocument();
  });

  it('its help holds the identity with the figures and every row meaning', async () => {
    render(<LossAccountingStatement statement={statement()} title="Day accounting" />);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Day accounting' }));
    const dialog = screen.getByRole('dialog', { name: 'About Day accounting' });
    expect(dialog).toHaveTextContent('Net accounted 132.00 t + unaccounted 8.00 t = shortfall 140.00 t');
    expect(within(dialog).getAllByRole('term').map((t) => t.textContent)).toContain('Verified recovery');
  });

  it('a host may give its own help texts (page 10); without them the texts stay as they were', async () => {
    const { unmount } = render(<LossAccountingStatement statement={statement()} helpOptions={{ title: 'About the accounting result', whatItShows: 'One period.', whenMissing: 'Not calculated.', tail: [{ heading: 'Data basis', text: 'Revision 2.' }] }} />);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Accounting result' }));
    const dialog = screen.getByRole('dialog', { name: 'About the accounting result' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'When figures are missing', 'Data basis']);
    expect(dialog).toHaveTextContent('One period.');
    expect(dialog).toHaveTextContent('Not calculated.');
    unmount();
    render(<LossAccountingStatement statement={statement()} />);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Accounting result' }));
    expect(screen.getByRole('dialog', { name: 'About Accounting result' })).toHaveTextContent('Include drafts');
  });

  it('embedded in a card that carries the marker and the help (an opened per-day row): neither is repeated', () => {
    render(<LossAccountingStatement statement={statement()} embedded testId="s" />);
    const s = within(screen.getByTestId('s'));
    expect(s.queryByTestId('statement-marker')).not.toBeInTheDocument();
    expect(s.queryByRole('button', { name: /About this card/ })).not.toBeInTheDocument();
  });
});
