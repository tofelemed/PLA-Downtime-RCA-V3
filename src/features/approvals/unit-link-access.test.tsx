import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { approvalItem } from '@/test/approval-item';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
const { RowActions } = await import('./approval-row-cells');
const { ApprovalBand } = await import('./approval-band');

const UNIT_TOTAL = approvalItem({
  id: 'upt-1', kind: 'unit-plant-total', kindLabel: 'Unit plant total', title: 'EX-01 plant total', resource: 'unit-plant-totals',
  commandId: 'upt-1', reviewHref: '/master-data/units/unit-1', unitName: 'EX-01', actions: [],
});

const mount = (node: JSX.Element) => render(<MemoryRouter>{node}</MemoryRouter>);

describe('Approvals unit link follows the Production unit page access (P5 follow-up)', () => {
  afterEach(() => {
    cleanup();
    actAs('SuperAdmin');
  });

  it('a Manager, who cannot open Production units, sees the unit name as plain text in the row', () => {
    actAs('Manager');
    mount(<RowActions item={UNIT_TOTAL} />);
    const actions = screen.getByTestId('approval-row-actions');
    expect(within(actions).queryByRole('link')).toBeNull();
    expect(within(actions).getByText('EX-01')).toBeTruthy();
  });

  it('a Manager gets no unit exit in the approval band; the band still names the unit', () => {
    actAs('Manager');
    mount(<ApprovalBand item={UNIT_TOTAL} backTo="/approvals" />);
    expect(screen.queryByRole('link', { name: /^Unit/ })).toBeNull();
    expect(screen.getByText('EX-01')).toBeTruthy();
  });

  it('a master-data administrator keeps the Unit link to the unit’s page', () => {
    mount(<RowActions item={UNIT_TOTAL} />);
    expect(screen.getByRole('link', { name: /^Unit/ }).getAttribute('href')).toBe('/master-data/units/unit-1');
  });
});
