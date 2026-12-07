import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import type { GoLiveCheckV2View, ReadinessCheckView } from '@/api/v2/types/equipment-readiness';
import { GoLiveCard } from './go-live-card';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', loading: false }) }));

const unitId = '10000000-0000-4000-8000-000000000001';
const check = (id: string, label: string, status: ReadinessCheckView['status']): ReadinessCheckView => ({ id, stepId: id, label, status, detail: `${label} detail`, coverage: null });
const CADENCE = check('cadence', 'PLA cadence', 'needs_attention');
const SIGNOFF = check('policy_signoff', 'Plant rules signed off', 'missing');
const gate = (extra: Partial<GoLiveCheckV2View> = {}): GoLiveCheckV2View => ({ unitId, from: '2026-11-06T00:00:00.000Z', live: null, passed: true, failing: [], checks: [check('unit', 'Active production unit', 'ready')], ...extra });
const FAILING = gate({ passed: false, failing: [CADENCE, SIGNOFF], checks: [CADENCE, SIGNOFF] });

let calls: V2Call[] = [];
function serve(view: GoLiveCheckV2View) {
  calls = stubV2Fetch((call) => {
    if (call.url.pathname === '/api/v2/equipment-setup/go-live') return jsonResponse(200, view);
    if (call.method === 'POST' && call.url.pathname === `/api/v2/units/${unitId}/go-live`) return jsonResponse(200, { id: unitId, liveFrom: '2026-11-06T00:00:00.000Z' });
    return undefined;
  });
}
const show = () =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}><GoLiveCard unitId={unitId} /></QueryClientProvider>);

beforeEach(() => actAs('manager_approver'));
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

describe('go-live card (7.8, R9)', () => {
  it('a failing gate names its checks and disables "Mark unit live" with that reason', async () => {
    serve(FAILING);
    show();
    expect(await screen.findByTestId('go-live-verdict')).toHaveTextContent('Not ready to go live: PLA cadence, Plant rules signed off');
    const button = screen.getByRole('button', { name: 'Mark unit live' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('Not ready to go live: PLA cadence, Plant rules signed off');
  });

  it('a passed gate: reza (manager approver) marks the unit live with an Idempotency-Key', async () => {
    serve(gate());
    show();
    const button = await screen.findByRole('button', { name: 'Mark unit live' });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
    expect(post?.body).toEqual({});
  });

  it('sara (production accountant) sees the verdict but no button', async () => {
    actAs('production_accountant');
    serve(gate());
    show();
    expect(await screen.findByTestId('go-live-verdict')).toHaveTextContent('Every gate check passes.');
    expect(screen.queryByRole('button', { name: 'Mark unit live' })).toBeNull();
  });

  it('a live unit shows "Live since" with the plant date and time, and no button', async () => {
    serve(gate({ live: { from: '2026-10-17T02:30:00.000Z', by: 'user-2', basis: 'gate' } }));
    show();
    expect(await screen.findByTestId('go-live-state')).toHaveTextContent(/^Live since 17 Oct.*06:00/);
    expect(screen.queryByRole('button', { name: 'Mark unit live' })).toBeNull();
  });

  it('a unit live before the gate reads so and lists its current failing checks', async () => {
    serve({ ...FAILING, live: { from: '2026-10-17T02:30:00.000Z', by: null, basis: 'migration' } });
    show();
    expect(await screen.findByTestId('go-live-state')).toHaveTextContent('Live before the go-live gate (checks not run)');
    expect(screen.getByText('Failing today: PLA cadence, Plant rules signed off')).toBeInTheDocument();
  });
});
