import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { UnitPeriodGrainView } from '@/api/v2/types/unit-cadence';
import { EXT1, EXT1_CADENCE_VIEWS, EXT1_PROPOSAL } from './cadence-fixtures';
import { CadenceCard } from './cadence-card';

const world = vi.hoisted(() => ({
  caps: { canEditLossAccounting: false, canApproveLossAccounting: false, isSuperAdmin: false },
  userId: 'user-reza',
  rows: [] as UnitPeriodGrainView[],
  requested: [] as unknown[],
  decided: [] as unknown[],
}));

vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => world.caps }));
vi.mock('@/features/auth/use-current-user-id', () => ({ useCurrentUserId: () => world.userId }));
vi.mock('@/features/settings/loss-accounting/use-unit-names', () => ({ useUnitNames: () => (id: string) => (id === EXT1 ? 'Extruder1' : undefined) }));
vi.mock('@/api/v2/queries/profiles', () => ({
  useProfiles: () => ({ isLoading: false, isError: false, data: { pages: [{ items: [{ unitId: EXT1 }, { unitId: EXT1 }], nextCursor: null }] }, refetch: vi.fn() }),
}));
vi.mock('@/api/v2/queries/loss-accounting', () => ({
  useLossAccountingInForce: (unitId: string) => ({
    isLoading: false,
    isError: false,
    data: { unit: { unitId, date: '2026-11-04', lossBasis: 'declared', grain: 'day', cadenceRowId: 'g2' }, anyDeclared: true },
  }),
}));
vi.mock('@/api/v2/queries/unit-cadence', () => ({
  useUnitPeriodGrains: () => ({ isLoading: false, isError: false, data: { items: world.rows }, refetch: vi.fn() }),
  useRequestCadence: () => ({ submit: async (body: unknown) => void world.requested.push(body), isPending: false, error: null }),
  useDecideCadence: () => ({ submit: async (input: unknown) => void world.decided.push(input), isPending: false, error: null }),
}));

const unitRow = () => screen.getByTestId('cadence-unit');

describe('PLA cadence card (4.10b, F10)', () => {
  beforeEach(() => {
    Object.assign(world, { caps: { canEditLossAccounting: false, canApproveLossAccounting: false, isSuperAdmin: false }, userId: 'user-reza', rows: [...EXT1_CADENCE_VIEWS], requested: [], decided: [] });
  });

  it('a reader with neither capability sees the unit and only its mode today; Propose change closed (owner 14 Dec 2026)', () => {
    render(<CadenceCard />);
    expect(within(unitRow()).getByText('Extruder1')).toBeInTheDocument();
    expect(within(unitRow()).getByTestId('cadence-mode')).toHaveTextContent('Declared · per day');
    expect(unitRow()).not.toHaveTextContent('Nov 2026');
    // "?", then "History" and "Propose change" in the card head, the latter closed with its reason; no decision buttons
    expect(screen.getAllByRole('button').filter((button) => !button.hasAttribute('disabled')).map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual(['About this card: PLA cadence', 'History']);
    expect(screen.getByRole('button', { name: 'Change PLA cadence' })).toBeDisabled();
  });

  it('History opens each unit’s dated cadence as From · Cadence, newest first (owner 14 Dec 2026)', async () => {
    render(<CadenceCard />);
    fireEvent.click(screen.getByRole('button', { name: 'History' }));
    const dialog = await screen.findByRole('dialog', { name: 'PLA cadence history' });
    const unit = within(dialog).getByTestId('cadence-history-unit');
    expect(within(unit).getByRole('heading', { name: 'Extruder1' })).toBeInTheDocument();
    const cells = within(unit).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent?.replace(/\s/g, ' ')));
    expect(cells).toEqual([['5 Nov 2026', 'Per shift'], ['4 Nov 2026', 'Per day'], ['1 Nov 2026', 'Per shift']]);
  });

  it('a writer (sara) sends exactly the DTO keys', async () => {
    Object.assign(world, { caps: { ...world.caps, canEditLossAccounting: true }, userId: 'user-sara' });
    render(<CadenceCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Change PLA cadence' }));
    fireEvent.change(screen.getByLabelText(/^From date/), { target: { value: '2026-11-06' } });
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'weigher fault' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    await vi.waitFor(() => expect(world.requested).toHaveLength(1));
    expect(world.requested[0]).toEqual({ unitId: EXT1, fromDate: '2026-11-06', grain: 'day', reason: 'weigher fault' });
  });

  it('an approver (reza) sees Approve on sara’s request and its preview; Reject needs a reason', async () => {
    Object.assign(world, { caps: { ...world.caps, canApproveLossAccounting: true }, rows: [...EXT1_CADENCE_VIEWS, EXT1_PROPOSAL] });
    render(<CadenceCard />);
    const request = screen.getByTestId('cadence-request');
    expect(request).toHaveTextContent('Waiting for approval: Per day 6 Nov 2026');
    expect(within(request).getByTestId('cadence-preview')).toHaveTextContent('6 Nov 2026: 2 periods to rebuild, 1 open revision');
    fireEvent.click(within(request).getByRole('button', { name: 'Approve' }));
    await vi.waitFor(() => expect(world.decided).toEqual([{ requestId: 'req-4', action: 'approve' }]));
    fireEvent.click(within(request).getByRole('button', { name: 'Reject…' }));
    expect(within(request).getByRole('button', { name: 'Reject request' })).toBeDisabled();
  });

  it('the author sees no Approve on her own request', () => {
    Object.assign(world, { caps: { ...world.caps, canApproveLossAccounting: true }, userId: 'user-sara', rows: [...EXT1_CADENCE_VIEWS, EXT1_PROPOSAL] });
    render(<CadenceCard />);
    const request = screen.getByTestId('cadence-request');
    expect(within(request).queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(request).toHaveTextContent('You authored this');
  });
});
