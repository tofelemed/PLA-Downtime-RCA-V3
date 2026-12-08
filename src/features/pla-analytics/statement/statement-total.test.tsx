import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { StatementTotal } from './statement-total';

const statement = (patch: Partial<LossStatementView> = {}): LossStatementView =>
  ({
    uom: 't', planned: '1392', actual: '1252', shortfall: '140', availability: '121', performance: '4', quality: '15',
    transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0', unaccountedClassified: '0', grossAttributed: '140', recovery: '8', recoveryVerified: true,
    netAccounted: '132', toleranceAdjustment: '0', unaccounted: '8', revisionState: 'provisional', ...patch,
  }) as LossStatementView;

const renderTotal = (s: LossStatementView, drills = {}) =>
  render(
    <MemoryRouter>
      <StatementTotal statement={s} drills={drills} />
    </MemoryRouter>,
  );

describe('StatementTotal (owner D8 Option A, D10 card help)', () => {
  it('shows each figure once: four tiles with their unit, the loss kinds and gross − recovery = net with the unit once per half', () => {
    renderTotal(statement());
    expect(screen.getByTestId('statement-total-planned')).toHaveTextContent('Planned production1,392.00t');
    expect(screen.getByTestId('statement-total-shortfall')).toHaveTextContent('140.00t');
    expect(screen.getByTestId('statement-total-unaccounted')).toHaveTextContent('8.00t');
    expect(screen.getAllByTestId('statement-total-kind').map((r) => r.dataset.key)).toEqual(['availability', 'performance', 'quality']);
    const ledger = screen.getAllByTestId('statement-total-ledger');
    expect(ledger.map((r) => r.dataset.key)).toEqual(['grossAttributed', 'recovery', 'netAccounted']);
    // the minus sits in the operator column like "=", the figure carries no sign (UI review 2.8); 2 decimals (1.13)
    expect(ledger[1]).toHaveTextContent(/^−Verified recovery8\.00$/);
    expect(ledger[2]).toHaveTextContent(/^=Net accounted loss132\.00$/);
    expect(screen.getByRole('heading', { name: 'Losses by kind · t' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How it is accounted · t' })).toBeInTheDocument();
  });

  it('a recovery of zero still reads as a subtraction: "−" in the operator column, the figure unsigned (UI review 2.8)', () => {
    renderTotal(statement({ recovery: '0', netAccounted: '140' }));
    const recovery = screen.getAllByTestId('statement-total-ledger')[1];
    expect(recovery.querySelector('td')).toHaveTextContent('−');
    expect(recovery).toHaveTextContent(/^−Verified recovery0\.00$/);
  });

  it('an in-page drill reads "Per day ↓" (down arrow), a drill that leaves the page keeps the exit arrow (UI review 2.7)', () => {
    renderTotal(statement(), { planned: { to: '/x#per-day', label: 'Per day', inPage: true }, unaccounted: { to: '/pla-analytics/reconciliation', label: 'Reconciliation' } });
    const perDay = within(screen.getByTestId('statement-total-planned')).getByRole('link', { name: 'Per day' });
    expect(perDay.querySelector('[data-in-page-glyph]')).not.toBeNull();
    expect(perDay.querySelector('[data-exit-glyph]')).toBeNull();
    const exit = within(screen.getByTestId('statement-total-unaccounted')).getByRole('link', { name: 'Reconciliation' });
    expect(exit.querySelector('[data-exit-glyph]')).not.toBeNull();
  });

  it('has no "?" on single figures (the card has one help button instead)', () => {
    renderTotal(statement());
    expect(screen.queryAllByRole('button', { name: /^About / })).toHaveLength(0);
  });

  it('draws each loss-kind bar as a share of the gross, and no bar when the gross is zero', () => {
    const { container, unmount } = renderTotal(statement());
    const fills = [...container.querySelectorAll<HTMLElement>('[data-testid="statement-total-kind"] [aria-hidden="true"] > span')];
    expect(fills.map((f) => f.style.width)).toEqual([`${(121 / 140) * 100}%`, `${(4 / 140) * 100}%`, `${(15 / 140) * 100}%`]);
    unmount();
    const zero = renderTotal(statement({ availability: '0', performance: '0', quality: '0', grossAttributed: '0', recovery: '0', netAccounted: '0', shortfall: '0', unaccounted: '0' }));
    expect(zero.container.querySelectorAll('[data-testid="statement-total-kind"] [aria-hidden="true"] > span')).toHaveLength(0);
  });

  it('an unknown figure reads "—", never 0', () => {
    renderTotal(statement({ planned: null, shortfall: null, unaccounted: null }));
    expect(screen.getByTestId('statement-total-planned')).toHaveTextContent('—');
    expect(screen.getByTestId('statement-total-unaccounted')).toHaveTextContent('—');
  });

  it('every figure given a drill links to its rows: tiles with their flat link, bars and ledger rows by their name', () => {
    renderTotal(statement(), {
      planned: { to: '/x#per-day', label: 'Per day' },
      availability: { to: '/losses?breakdown=loss-events&oee=availability', label: 'Loss events' },
      unaccounted: { to: '/pla-analytics/reconciliation', label: 'Reconciliation' },
    });
    expect(within(screen.getByTestId('statement-total-planned')).getByRole('link', { name: 'Per day' })).toHaveAttribute('href', '/x#per-day');
    expect(screen.getByRole('link', { name: 'Equipment downtime loss' })).toHaveAttribute('href', '/losses?breakdown=loss-events&oee=availability');
    expect(within(screen.getByTestId('statement-total-unaccounted')).getByRole('link', { name: 'Reconciliation' })).toBeInTheDocument();
  });
});
