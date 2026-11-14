import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { stubAdmin } from '@/features/admin/page62-test-fixtures';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import { BASIS_INFO, EFFECTIVE_INFO, GRAIN_INFO, TARGET_INFO } from '../settings-help';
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
    for (const part of ['Accounting period', 'Loss basis', 'Effective from']) expect(within(sheet).getByRole('group', { name: part })).toBeInTheDocument();
    for (const id of ['loss-grain', 'loss-basis', 'loss-target', 'loss-unit', 'loss-product', 'loss-tolerance']) expect(within(sheet).getByTestId(id)).toHaveClass('h-10');
    expect(within(sheet).queryByRole('button', { name: /^About (Grain|Loss basis|Target|Effective from)$/ })).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'About this card: Change loss accounting' }));
    const help = await screen.findByRole('dialog', { name: 'About a loss accounting change' });
    for (const text of [GRAIN_INFO, BASIS_INFO, TARGET_INFO, EFFECTIVE_INFO]) expect(help).toHaveTextContent(text);
  });
});
