import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import type { ReliabilityFormat } from '../shared/use-reliability-format';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { StandbyRegisterForm } = await import('./standby-register-form');

const ASSET = { id: 'a1', code: 'P-101B', name: 'Standby feed pump', unitId: 'u1', retiredAt: null, rowVersion: 1 };
const year = new Date().getUTCFullYear();
const FORMAT: ReliabilityFormat = {
  timezone: 'UTC',
  dateTime: (iso) => iso ?? '',
  shortDateTime: (iso) => iso ?? '',
  number: (value) => String(value),
  percent: (value, digits) => `${value.toFixed(digits)} %`,
  duration: (seconds) => `${seconds} s`,
};

function reply(call: V2Call) {
  if (call.url.pathname.endsWith('/assets')) return jsonResponse(200, listPage([ASSET]));
  if (call.url.pathname.endsWith('/standby-equipment') && call.method === 'POST') {
    return jsonResponse(201, { id: 's1', assetId: 'a1', unitId: 'u1', evaluation: 'demand', notes: null, effectiveFrom: `${year}-11-14T10:20:00.000Z`, effectiveTo: null, rowVersion: 1 });
  }
  return undefined;
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter>
        <StandbyRegisterForm format={FORMAT} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

// Page 47 ruling 24: 40 px fields, "Standby from" with its hint, Register says why it is disabled, the short date in the result
describe('page 47 · Register standby form', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('Register is disabled and says why until an asset is chosen', async () => {
    show();
    const register = screen.getByRole('button', { name: 'Register' });
    expect(register).toBeDisabled();
    expect(register).toHaveAccessibleDescription('Choose an asset first.');
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'Standby feed pump · P-101B' }).length).toBeGreaterThan(0));
    fireEvent.change(screen.getByLabelText(/^Asset/), { target: { value: 'a1' } });
    expect(register).toBeEnabled();
    expect(screen.queryByText('Choose an asset first.')).toBeNull();
  });

  it('40 px fields; "Standby from" with the hint "Leave empty to start now."', () => {
    show();
    expect(screen.getByLabelText(/^Asset/)).toHaveClass('h-10');
    expect(screen.getByLabelText('Evaluated')).toHaveClass('h-10');
    const from = screen.getByRole('group', { name: 'Standby from' });
    for (const box of within(from).getAllByRole('textbox')) expect(box.className).not.toContain('h-9');
    expect(screen.getByText('Leave empty to start now.')).toBeInTheDocument();
    expect(screen.queryByText(/empty = now/)).toBeNull();
  });

  it('the result message names the start in the short plant form', async () => {
    show();
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'Standby feed pump · P-101B' }).length).toBeGreaterThan(0));
    fireEvent.change(screen.getByLabelText(/^Asset/), { target: { value: 'a1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    const dialog = await screen.findByTestId('save-result-dialog');
    expect(within(dialog).getByText('On demand (failed starts per demand), on standby from 14 Nov 10:20.')).toBeInTheDocument();
  });
});
