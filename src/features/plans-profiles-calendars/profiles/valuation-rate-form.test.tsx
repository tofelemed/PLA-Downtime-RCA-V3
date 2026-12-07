import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { ValuationRateForm } = await import('./valuation-rate-form');

/** HDPE-TRAIN finance (guide lesson 21): grade HD5502, contribution margin 150 USD/t from the Day shift of 1 Dec (06:00 Tehran). */
describe('valuation rate form, USD only (owner decision 9)', () => {
  let calls: V2Call[];
  const onDone = vi.fn();
  const renderForm = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <MemoryRouter>
          <ValuationRateForm profileId="p-hd5502" uom="t" timezone="Asia/Tehran" onDone={onDone} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  const fill = (value: string) => {
    fireEvent.change(screen.getByLabelText('Value'), { target: { value } });
    fireEvent.change(screen.getByLabelText('Effective from date'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Effective from time'), { target: { value: '06:00' } });
  };
  const posted = () => calls.filter((call) => call.method === 'POST').map((call) => call.body);

  beforeEach(() => {
    onDone.mockReset();
    calls = stubV2Fetch((call) => (call.method === 'POST' ? jsonResponse(201, { id: 'v1' }) : jsonResponse(200, listPage([]))));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the currency as the text "USD" (no choice) and sends 150 in USD', async () => {
    renderForm();
    expect(screen.queryByLabelText('Currency')).toBeNull();
    expect(screen.getByTestId('valuation-currency')).toHaveTextContent('CurrencyUSD');
    fill('150');
    fireEvent.click(screen.getByTestId('valuation-save'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(posted()).toEqual([{ profileId: 'p-hd5502', basis: 'contribution_margin', value: '150', currency: 'USD', effectiveFrom: '2026-12-01T02:30:00.000Z', effectiveTo: null }]);
  });

  it('a rework yield shows no currency and is sent without one', async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText('Basis'), { target: { value: 'rework_yield' } });
    expect(screen.queryByTestId('valuation-currency')).toBeNull();
    fill('0.9');
    fireEvent.click(screen.getByTestId('valuation-save'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(posted()[0]).not.toHaveProperty('currency');
  });
});
