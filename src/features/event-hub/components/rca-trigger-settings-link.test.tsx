import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { RcaTriggerSettingsLink } = await import('./rca-trigger-settings-link');

describe('RCA trigger settings link (E-L2; page 32 Ask 1: every role that reaches the Event Hub)', () => {
  afterEach(() => actAs('SuperAdmin'));

  it.each(['manager_approver', 'Operator', 'production_engineer', 'reliability_engineer', 'viewer'])('is shown to %s', (role) => {
    actAs(role);
    render(<MemoryRouter><RcaTriggerSettingsLink /></MemoryRouter>);
    const link = screen.getByRole('link', { name: 'RCA trigger settings' });
    expect(link).toHaveAttribute('href', '/events/rca-triggers');
    // page 29 ruling 2: a flat exit at the band's far end, with the exit glyph and no settings icon or button look
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(link.querySelectorAll('svg')).toHaveLength(1);
    expect(link.className).not.toMatch(/\bborder\b|\bh-10\b/);
  });

  it('is hidden from a user with no role in the plant', () => {
    actAs('');
    render(<MemoryRouter><RcaTriggerSettingsLink /></MemoryRouter>);
    expect(screen.queryByTestId('rca-trigger-settings')).toBeNull();
  });
});
