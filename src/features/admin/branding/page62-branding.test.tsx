import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import { stubAdmin } from '../page62-test-fixtures';
import { BrandingSection } from './branding-section';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

beforeEach(() => {
  actAs('SuperAdmin');
  stubAdmin();
});
afterEach(() => vi.unstubAllGlobals());

describe('page 62: branding', () => {
  it('four label + value cards; Edit (small, grey) opens a card\'s fields in a dialog; the colors are shown with one "!"', async () => {
    renderAt(<BrandingSection />, '/admin?tab=branding', '/admin');
    const grid = await screen.findByTestId('branding');
    for (const title of ['Name', 'Logo and browser icon', 'Logo frame', 'Colors']) expect(within(grid).getByRole('heading', { name: title })).toBeInTheDocument();
    expect(grid).not.toHaveTextContent(/colour/i);
    const colors = within(grid).getByTestId('branding-card-colors');
    expect(within(colors).getByRole('button', { name: 'Colors come from the Traverse design system.' })).toBeInTheDocument();
    expect(within(colors).queryByRole('button', { name: /^Edit/ })).toBeNull();
    expect(within(grid).getByRole('button', { name: 'About this card: Logo frame' })).toBeInTheDocument();
    fireEvent.click(within(grid).getByRole('button', { name: 'Edit name' }));
    const dialog = await screen.findByRole('dialog', { name: /Name/ });
    expect(within(dialog).getByLabelText(/Application name/)).toHaveClass('h-8');
    expect(within(dialog).getByLabelText(/Application name/)).toHaveValue('Traverse Forge');
  });
});
