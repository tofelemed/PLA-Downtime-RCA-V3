import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { V2RequestOptions } from '@/api/v2/client';
import { useLossAccountingMode } from './use-loss-accounting-mode';

const auth = vi.hoisted(() => ({ session: { user: { id: 'u1' }, tenant: { id: 'tenant-a' } } }));
const server = vi.hoisted(() => ({ fail: false, policy: {} as Record<string, unknown>, unit: null as Record<string, unknown> | null, anyDeclared: false, calls: [] as Array<Record<string, unknown>> }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, loading: false }) }));
vi.mock('@/api/v2/client', () => ({
  v2Request: vi.fn(async (request: V2RequestOptions) => {
    server.calls.push({ path: request.path, ...(request.query ?? {}) });
    if (server.fail) throw new Error('boom');
    return { status: 200, data: { policyId: 'p1', version: 2, unitId: null, effectiveFrom: '2026-10-01T00:00:00.000Z', notes: null, policy: server.policy, unit: server.unit, anyDeclared: server.anyDeclared } };
  }),
}));

const policy = (over: Record<string, unknown>) => ({
  lossBasis: 'computed', targetSource: 'plan', accountingProductId: null, stopsCrossCheck: true, identityTolerance: 0, ...over,
});
const unitBlock = (over: Record<string, unknown>) => ({ unitId: 'u-1', date: '2027-03-01', lossBasis: 'computed', grain: 'shift', cadenceRowId: null, ...over });

describe('useLossAccountingMode', () => {
  let client: QueryClient;
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    server.fail = false;
    server.unit = null;
    server.anyDeclared = false;
    server.calls = [];
  });

  it('with a unit reads declared and day from the server’s unit block (its PLA cadence row)', async () => {
    server.policy = policy({ lossBasis: 'declared', targetSource: 'declared' });
    server.unit = unitBlock({ lossBasis: 'declared', grain: 'day', cadenceRowId: 'g-1' });
    const { result } = renderHook(() => useLossAccountingMode('u-1'), { wrapper });
    await waitFor(() => expect(result.current.isDeclared).toBe(true));
    expect(result.current).toMatchObject({ grain: 'day', lossBasis: 'declared', targetSource: 'declared', isDay: true, isLoading: false });
    expect(result.current).not.toHaveProperty('accountingUnitId');
    expect(server.calls[0]).toMatchObject({ path: '/loss-accounting', unitId: 'u-1' });
  });

  it('a unit without a cadence row under a declared plant reads computed per shift', async () => {
    server.policy = policy({ lossBasis: 'declared', targetSource: 'declared' });
    server.unit = unitBlock({});
    const { result } = renderHook(() => useLossAccountingMode('u-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current).toMatchObject({ grain: 'shift', lossBasis: 'computed', targetSource: 'plan', isDeclared: false, isDay: false });
  });

  it('keeps the computed per-shift flags for the default policy', async () => {
    server.policy = policy({});
    const { result } = renderHook(() => useLossAccountingMode(), { wrapper });
    await waitFor(() => expect(server.calls.length).toBe(1));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current).toMatchObject({ isDeclared: false, isDay: false });
  });

  it('falls back to the computed / shift defaults when the read fails', async () => {
    server.fail = true;
    const { result } = renderHook(() => useLossAccountingMode('u-1'), { wrapper });
    await waitFor(() => expect(server.calls.length).toBe(1));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current).toEqual({ grain: 'shift', lossBasis: 'computed', targetSource: 'plan', isDeclared: false, isDay: false, isLoading: false, perUnit: false, anyDeclared: false });
  });

  it('without a unit the plant is never labelled declared or per day, even under a declared plant-wide version (F10)', async () => {
    server.policy = policy({ lossBasis: 'declared', targetSource: 'declared' });
    server.anyDeclared = true;
    const { result } = renderHook(() => useLossAccountingMode(), { wrapper });
    await waitFor(() => expect(result.current.anyDeclared).toBe(true));
    expect(result.current).toMatchObject({ perUnit: true, isDeclared: false, isDay: false, grain: 'shift', lossBasis: 'computed', targetSource: 'plan' });
  });

  it('with Extruder1 on a day row the mode is the server’s: declared, per day', async () => {
    server.policy = policy({ lossBasis: 'declared', targetSource: 'declared' });
    server.unit = unitBlock({ unitId: 'ext1', date: '2026-11-04', lossBasis: 'declared', grain: 'day', cadenceRowId: 'g2' });
    const { result } = renderHook(() => useLossAccountingMode('ext1'), { wrapper });
    await waitFor(() => expect(result.current.isDeclared).toBe(true));
    expect(result.current).toMatchObject({ perUnit: false, isDay: true });
  });
});
