import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { approvalItem } from '@/test/approval-item';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
const { RowActions } = await import('./approval-row-cells');
const { ApprovalHeaderFacts, ApprovalWorkspaceButton } = await import('./approval-detail-header');
const { useWorkspaceLink } = await import('./use-workspace-link');

const UNIT_TOTAL = approvalItem({
  id: 'upt-1', kind: 'unit-plant-total', kindLabel: 'Unit plant total', title: 'EX-01 plant total', resource: 'unit-plant-totals',
  commandId: 'upt-1', reviewHref: '/master-data/units/unit-1', unitName: 'EX-01', actions: [],
});

const mount = (node: JSX.Element) => render(<MemoryRouter>{node}</MemoryRouter>);

/** The approval page's header pieces, as the page builds them for this reader. */
function DetailHead({ item }: { item: typeof UNIT_TOTAL }) {
  const link = useWorkspaceLink(item);
  return (
    <>
      <ApprovalHeaderFacts item={item} />
      {link && <ApprovalWorkspaceButton link={link} />}
    </>
  );
}

describe('Approvals unit link follows the Production unit page access (P5 follow-up)', () => {
  afterEach(() => {
    cleanup();
    actAs('SuperAdmin');
  });

  it('a list row holds no link at all (owner P01): the whole row opens the approval page', () => {
    actAs('SuperAdmin');
    mount(<RowActions item={{ ...UNIT_TOTAL, decisionBlockedReason: 'Decided on the unit page.' }} />);
    expect(within(screen.getByTestId('approval-row-actions')).queryByRole('link')).toBeNull();
  });

  it('a Manager gets no unit button in the approval page header; the header still names the unit', () => {
    actAs('Manager');
    mount(<DetailHead item={UNIT_TOTAL} />);
    expect(screen.queryByRole('link', { name: /^Unit/ })).toBeNull();
    expect(screen.getByTestId('approval-facts')).toHaveTextContent(/Unit:\s*EX-01/);
  });

  it('a master-data administrator keeps the Unit button to the unit’s page, without an arrow', () => {
    mount(<DetailHead item={UNIT_TOTAL} />);
    const link = screen.getByRole('link', { name: /^Unit/ });
    expect(link.getAttribute('href')).toBe('/master-data/units/unit-1');
    expect(link.querySelector('[data-exit-glyph]')).toBeNull();
  });
});
