import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch } from '@/test/v2-fetch';
import type { EquipmentReadinessView } from '@/api/v2/types/equipment-readiness';
import { EquipmentSetupPhasePage } from './setup-phase-page';
import { stepReadiness } from './readiness-model';
import { setupStep } from './setup-steps';

const plant = vi.hoisted(() => ({ id: 'tenant-a' }));
vi.mock('./use-step-records', () => ({ useMqttConnectionId: () => null, useUnitPlanId: () => null }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { tenant: { id: plant.id } } }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Dubai', loading: false }) }));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
const unitId = '10000000-0000-4000-8000-000000000001';
const productId = '10000000-0000-4000-8000-000000000002';
vi.mock('@/features/master-data/api/use-record-queries', () => ({ useRecordLookup: () => ({ items: [{ id: '10000000-0000-4000-8000-000000000002', code: 'HDPE-A', name: 'HDPE A' }], isLoading: false, isPending: false, isError: false, complete: true }) }));
vi.mock('@/features/master-data/api/use-master-data-summary', () => ({ useMasterDataSummary: () => ({ data: undefined, isLoading: true, isError: false, refetch: vi.fn() }) }));
const from = '2027-01-01T00:00:00.000Z', to = '2027-01-02T00:00:00.000Z';
const snapshot = (tenantId = 'tenant-a', product = productId): EquipmentReadinessView => ({ tenantId, unitId, productId: product, operatingMode: 'normal', from, to, asOf: to, checks: [
  { id: 'profile', stepId: 'profiles', label: 'Approved profile coverage', status: 'ready', detail: 'Approved profile covers the full window.', coverage: 1 },
  { id: 'planning_rate', stepId: 'profiles', label: 'Approved planning rate', status: 'missing', detail: 'Approve a planning rate.', coverage: 0 },
  { id: 'calendar', stepId: 'calendar', label: 'Published calendar coverage', status: 'needs_attention', detail: 'Some days have no published calendar.', coverage: 0.8 },
  { id: 'events', stepId: 'events', label: 'Event and coding evidence', status: 'not_checked', detail: 'Review the coding gate.', coverage: null },
] });
function show(value = unitId) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const path = value ? `/equipment-setup/phase/rules?unitId=${value}` : '/equipment-setup/phase/rules';
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes><Route path="/equipment-setup/phase/:phaseKey" element={<EquipmentSetupPhasePage />} /></Routes></MemoryRouter></QueryClientProvider>);
}
const stepBadge = () => document.getElementById('setup-step-profiles')!.closest('li')!.querySelector('[aria-label="Readiness check"]');
beforeEach(() => {
  actAs('SuperAdmin'); plant.id = 'tenant-a'; vi.clearAllMocks(); sessionStorage.clear();
  sessionStorage.setItem(`proact:equipment-readiness:v2:tenant-a:user-1:${unitId}`, JSON.stringify({ productId, operatingMode: 'normal', range: { from, to } }));
});
afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });

describe('automatic equipment readiness', () => {
  it('shows server evidence and gaps, with useful actions and no mutation requests', async () => {
    const calls: string[] = [];
    stubV2Fetch((call) => { calls.push(call.method); return jsonResponse(200, snapshot()); });
    show();
    await screen.findByText('Approved profile covers the full window.');
    expect(screen.getByTestId('readiness-line')).toHaveTextContent('Missing 1 · Needs attention 1 · Passed 1');
    expect(stepBadge()).toHaveTextContent('Missing');
    // the "As of" time names no zone; the explanation and the operating-mode rule are in the card's help
    expect(screen.getByText(/^As of /)).not.toHaveTextContent('Asia/Dubai');
    expect(screen.queryByText(/Updates on return and every minute/)).toBeNull();
    expect(screen.queryByText(/Must match the production profile/)).toBeNull();
    // card-head filters are 28 px (owner 14 Dec 2026)
    expect(screen.getByRole('combobox', { name: 'Product grade' })).toHaveClass('h-7');
    expect(screen.getByLabelText('Operating mode')).toHaveClass('h-7');
    expect(screen.getByTestId('readiness-filters')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /To approve/ })).toBeNull();
    expect(within(screen.getByRole('table', { name: 'Equipment readiness checks' })).getAllByRole('link', { name: `Go to ${setupStep('profiles').page}` })[0]).toHaveAttribute('href', '/setup/profiles');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh checks' }));
    await waitFor(() => expect(calls.length).toBeGreaterThan(1));
    expect(new Set(calls)).toEqual(new Set(['GET']));
  });
  it('no help dialog: the operating-mode and window rules are the hover lines of their fields', async () => {
    stubV2Fetch(() => jsonResponse(200, snapshot()));
    show();
    await screen.findByText('Approved profile covers the full window.');
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(screen.getByLabelText('Operating mode').closest('[title]')).toHaveAttribute('title', 'Must match the production profile. Applied when you leave this field.');
    expect(screen.getByRole('group', { name: 'Window' })).toHaveAttribute('title', 'Whole production days, at most 31.');
  });
  it('clears previously successful badges when refresh fails', async () => {
    let fail = false;
    stubV2Fetch(() => fail ? jsonResponse(503, { code: 'SERVICE_UNAVAILABLE', message: 'Readiness is temporarily unavailable', retryable: false }) : jsonResponse(200, snapshot()));
    show(); await screen.findByText('Approved profile covers the full window.');
    fail = true; fireEvent.click(screen.getByRole('button', { name: 'Refresh checks' }));
    await waitFor(() => expect(screen.queryByText('Approved profile covers the full window.')).toBeNull(), { timeout: 5000 });
    expect(stepBadge()).toBeNull();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
  it('requires an actual selected unit before issuing any readiness request', () => {
    const calls: string[] = []; stubV2Fetch((call) => { if (call.url.pathname.includes('readiness')) calls.push(call.method); return jsonResponse(200, snapshot()); });
    show('');
    expect(screen.queryByRole('region', { name: 'Readiness' })).toBeNull();
    expect(calls).toEqual([]); expect(stepBadge()).toBeNull();
  });
  it('keeps unresolved checks visible instead of calling a partly checked step complete', () => {
    const checks = snapshot().checks;
    expect(stepReadiness(checks.filter((check) => check.stepId === 'profiles'))).toBe('missing');
    expect(stepReadiness([checks[0], checks[3]])).toBe('not_checked');
    expect(stepReadiness([])).toBe('not_checked');
  });
});
