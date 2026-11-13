import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const { PlanSelect } = await import('./plan-select');

const plan = (id: string, from: string) => ({ id, name: `plan ${id}`, currentVersion: 1, version: { id: `${id}-v1`, planId: id, version: 1, unitId: 'u1', validFrom: from, validTo: from, approvalState: 'approved' } });
const PLANS = [plan('p1', '2026-10-17T02:30:00Z'), plan('p2', '2026-10-18T02:30:00Z')];

function Address() {
  const { pathname, search } = useLocation();
  return <p data-testid="address">{`${pathname}${search}`}</p>;
}

function open(hrefOf?: (id: string) => string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/x?state=review']}>
        <PlanSelect planId="p1" planName="plan p1" hrefOf={hrefOf} />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PlanSelect target (page 34 ruling 2, opt-in)', () => {
  beforeEach(() => {
    stubV2Fetch((call) => (call.url.pathname.endsWith('/production-plans') ? jsonResponse(200, listPage(PLANS)) : undefined));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('without hrefOf the stepper opens the period grid with the grid filters, as before', async () => {
    open();
    const newer = await screen.findByRole('button', { name: 'Newer plan' });
    await waitFor(() => expect(newer).not.toHaveAttribute('aria-disabled'));
    fireEvent.click(newer);
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/plans/p2?state=review'));
  });

  it('with hrefOf the stepper opens the given address', async () => {
    open((id) => `/planning/plans/${id}`);
    const newer = await screen.findByRole('button', { name: 'Newer plan' });
    await waitFor(() => expect(newer).not.toHaveAttribute('aria-disabled'));
    fireEvent.click(newer);
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/planning/plans/p2'));
  });
});
