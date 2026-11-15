import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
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
  it('titled parts at 40 px; the colour reason once; Save at the foot, Reset apart', async () => {
    renderAt(<BrandingSection />, '/admin?tab=branding', '/admin');
    const card = (await screen.findByRole('heading', { name: 'Branding' })).closest('section') as HTMLElement;
    for (const part of ['Name', 'Logo and browser icon', 'Logo frame', 'Colors']) expect(within(card).getByRole('group', { name: part })).toBeInTheDocument();
    expect(within(card).getAllByText('Colors come from the Traverse design system.')).toHaveLength(1);
    expect(card).not.toHaveTextContent(/colour/i);
    for (const label of [/Primary color/, /Secondary color/, /Frame background opacity/]) expect(within(card).getByLabelText(label)).toBeDisabled();
    expect(within(card).getByLabelText(/Application name/)).toHaveClass('h-10');
    const buttons = within(card).getAllByRole('button').map((button) => button.textContent?.trim());
    expect(buttons.indexOf('Reset to defaults')).toBeGreaterThan(buttons.indexOf('Save changes'));
    expect(within(card).getByRole('button', { name: 'About this card: Branding' })).toBeInTheDocument();
  });
});
