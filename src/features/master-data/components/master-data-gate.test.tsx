import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { capabilitiesOf } from '@/features/auth/capabilities';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { MasterDataGate } = await import('./master-data-gate');

const show = (path: string, title: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <MasterDataGate title={title}>
        <p>Body</p>
      </MasterDataGate>
    </MemoryRouter>,
  );

// Page 51 S2 (X-1): a refusal keeps the area's tab row whenever the reader may open another page of it
describe('MasterDataGate refusal', () => {
  afterEach(() => actAs('SuperAdmin'));

  it('an operator refused a Production rules page gets the eyebrow and the tab row of the page it may open', () => {
    actAs('operator');
    show('/master-data/stop-policy', 'Stop and plan policy');
    expect(screen.getByText('Your roles in this plant do not include Stop and plan policy.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
    const row = screen.getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(row).getAllByRole('link').map((link) => link.textContent)).toEqual(['Standby equipment']);
    expect(screen.queryByText('Body')).toBeNull();
  });

  it('a reader who may open no other page of the area gets the refusal with no tab row', () => {
    actAs('operator');
    show('/master-data/rca/templates', 'RCA templates');
    expect(screen.getByText('Your roles in this plant do not include RCA templates.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Pages of this setup area' })).toBeNull();
  });
});

// Page 51 Ask 51.2: Production rules reaches every analysis role, writes unchanged
describe('Production rules reach (Ask 51.2)', () => {
  it.each(['production_accountant', 'production_engineer', 'quality_approver'])('%s reaches Production rules read-only', (role) => {
    const capabilities = capabilitiesOf([role]);
    expect(capabilities.canReachProductionRules).toBe(true);
    expect(capabilities.canWriteOeePolicy).toBe(false);
  });

  it('only the manager approver records policy versions', () => {
    expect(capabilitiesOf(['manager_approver']).canWriteOeePolicy).toBe(true);
  });
});
