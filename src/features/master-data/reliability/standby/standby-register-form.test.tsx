import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import type { ReliabilityFormat } from '../shared/use-reliability-format';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { StandbyRegisterDialog } = await import('./standby-register-form');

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
const SAVED = { id: 's1', assetId: 'a1', unitId: 'u1', evaluation: 'running', notes: null, effectiveFrom: `${year}-11-14T10:20:00.000Z`, effectiveTo: null, rowVersion: 1 };

const state = vi.hoisted(() => ({ refuse: false }));

function reply(call: V2Call) {
  if (call.url.pathname.endsWith('/assets')) return jsonResponse(200, listPage([ASSET]));
  if (call.url.pathname.endsWith('/standby-equipment') && call.method === 'POST') {
    return state.refuse ? jsonResponse(409, errorBody('STANDBY_OVERLAP', 'The asset is already on standby duty')) : jsonResponse(201, SAVED);
  }
  return undefined;
}

const onClose = vi.fn();
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter>
        <StandbyRegisterDialog format={FORMAT} onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const dialog = () => screen.getByTestId('standby-register-dialog');
const chooseAsset = async () => {
  await waitFor(() => expect(within(dialog()).getAllByRole('option', { name: 'Standby feed pump · P-101B' }).length).toBeGreaterThan(0));
  fireEvent.change(within(dialog()).getByLabelText(/^Asset/), { target: { value: 'a1' } });
};

// owner 14 Dec 2026: Register standby as a step form in its dialog — Standby → Review → success or failure
describe('Register standby dialog (steps)', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    state.refuse = false;
    onClose.mockReset();
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('Next is closed and says why until an asset is chosen; no hint under "Standby from" (on hover)', async () => {
    show();
    const nextButton = within(dialog()).getByRole('button', { name: 'Next' });
    expect(nextButton).toBeDisabled();
    expect(nextButton).toHaveAccessibleDescription('Choose an asset first.');
    expect(within(dialog()).queryByText('Leave empty to start now.')).toBeNull();
    expect(within(dialog()).getByRole('group', { name: 'Standby from' }).closest('[title]')).toHaveAttribute('title', 'Leave empty to start now.');
    await chooseAsset();
    expect(nextButton).toBeEnabled();
  });

  it('reviews, sends the same body and ends in the success step; Add another starts an empty form', async () => {
    show();
    await chooseAsset();
    fireEvent.change(within(dialog()).getByLabelText('Evaluated'), { target: { value: 'running' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Next' }));
    const review = await within(dialog()).findByTestId('standby-register-review');
    expect(review).toHaveTextContent('Standby feed pump · P-101B');
    expect(review).toHaveTextContent('Now');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Register' }));
    const result = await within(dialog()).findByTestId('step-result-success');
    expect(within(result).getByText('Standby equipment registered')).toBeInTheDocument();
    expect(within(result).getByText('Standby feed pump · P-101B · On running (operating MTBF) · on standby from 14 Nov 10:20')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ assetId: 'a1', evaluation: 'running' });
    fireEvent.click(within(result).getByRole('button', { name: 'Add another' }));
    expect((within(dialog()).getByLabelText(/^Asset/) as HTMLSelectElement).value).toBe('');
    expect((within(dialog()).getByLabelText('Evaluated') as HTMLSelectElement).value).toBe('demand');
  });

  it('a refusal is the failure step with the reason; Back to the form keeps the choice', async () => {
    state.refuse = true;
    show();
    await chooseAsset();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Next' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Register' }));
    const result = await within(dialog()).findByTestId('step-result-error');
    expect(result).toHaveTextContent('The registration was not saved');
    fireEvent.click(within(result).getByRole('button', { name: 'Back to the form' }));
    expect((within(dialog()).getByLabelText(/^Asset/) as HTMLSelectElement).value).toBe('a1');
  });

  it('Cancel closes the dialog', () => {
    show();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });
});
