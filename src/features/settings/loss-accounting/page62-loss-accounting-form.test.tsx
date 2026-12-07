import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { stubAdmin } from '@/features/admin/page62-test-fixtures';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import { BASIS_INFO, CADENCE_INFO, EFFECTIVE_INFO, TARGET_INFO } from '../settings-help';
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

async function openSheet() {
  renderAt(<LossAccountingCard />, '/admin?tab=settings', '/admin');
  fireEvent.click(await screen.findByTestId('loss-change'));
  return screen.findByRole('dialog', { name: /Change loss accounting/ });
}

describe('page 62: the Change loss accounting sheet', () => {
  it('titled parts at 40 px, no field ⓘ; the sheet’s one help holds the four meanings', async () => {
    const sheet = await openSheet();
    for (const part of ['Loss basis', 'Effective from']) expect(within(sheet).getByRole('group', { name: part })).toBeInTheDocument();
    for (const id of ['loss-basis', 'loss-target', 'loss-product', 'loss-tolerance']) expect(within(sheet).getByTestId(id)).toHaveClass('h-10');
    // P4 4.2b: no grain, day start or accounting unit field; the PLA cadence owns them
    for (const id of ['loss-grain', 'loss-unit', 'loss-day-start']) expect(within(sheet).queryByTestId(id)).toBeNull();
    expect(within(sheet).queryByRole('button', { name: /^About (Grain|Loss basis|Target|Effective from)$/ })).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'About this card: Change loss accounting' }));
    const help = await screen.findByRole('dialog', { name: 'About a loss accounting change' });
    for (const text of [CADENCE_INFO, BASIS_INFO, TARGET_INFO, EFFECTIVE_INFO]) expect(help).toHaveTextContent(text);
  });
});
