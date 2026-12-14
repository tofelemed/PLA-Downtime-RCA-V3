import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { stubAdmin } from '@/features/admin/page62-test-fixtures';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import { LossAccountingCard } from './loss-accounting-card';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'site', loading: false }) }));

beforeEach(() => {
  actAs('production_accountant', 'sara');
  stubAdmin();
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

async function openDialog() {
  renderAt(<LossAccountingCard />, '/admin?tab=settings', '/admin');
  fireEvent.click(await screen.findByTestId('loss-change'));
  return screen.findByRole('dialog', { name: 'Propose change: Loss accounting' });
}

describe('page 62 / owner 14 Dec 2026: the loss accounting proposal', () => {
  it('a compact dialog with a step form (Loss basis · Effective from · Review); 32 px fields; no field ⓘ and no hint text', async () => {
    const dialog = await openDialog();
    for (const step of ['Loss basis', 'Effective from', 'Review']) expect(within(dialog).getAllByText(step).length).toBeGreaterThan(0);
    for (const id of ['loss-basis', 'loss-target', 'loss-product', 'loss-tolerance']) expect(within(dialog).getByTestId(id)).toHaveClass('h-8');
    // P4 4.2b: no grain, day start or accounting unit field; the PLA cadence owns them
    for (const id of ['loss-grain', 'loss-unit', 'loss-day-start']) expect(within(dialog).queryByTestId(id)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /^About / })).toBeNull();
    expect(within(dialog).queryByText(/no plan covers the day/)).toBeNull();
  });
});
