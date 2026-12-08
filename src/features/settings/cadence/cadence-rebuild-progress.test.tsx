import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CadenceRebuildProgress } from './cadence-rebuild-progress';

const world = vi.hoisted(() => ({ job: undefined as Record<string, unknown> | undefined, invalidated: [] as unknown[] }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/api/v2/queries/unit-cadence', () => ({ useCadenceRebuildJob: () => ({ data: world.job }) }));
vi.mock('@/api/v2/queries/invalidation', () => ({ invalidateForChange: async (_client: unknown, notice: unknown) => void world.invalidated.push(notice) }));

const show = () => render(<QueryClientProvider client={new QueryClient()}><CadenceRebuildProgress jobId="job-1" /></QueryClientProvider>);

describe('a large cadence approval applied by a job (P7 perf C)', () => {
  beforeEach(() => Object.assign(world, { job: undefined, invalidated: [] }));

  it('says the approval is accepted while the job waits or runs, and refreshes nothing yet', () => {
    show();
    expect(screen.getByRole('status')).toHaveTextContent('Approval accepted: the periods are being rebuilt');
    world.job = { id: 'job-1', state: 'running', result: null, errorCode: null };
    show();
    expect(screen.getAllByRole('status')[1]).toHaveTextContent('Approval accepted: the periods are being rebuilt');
    expect(world.invalidated).toEqual([]);
  });

  it('reports what was rebuilt and refreshes the cadence reads once done', async () => {
    world.job = { id: 'job-1', state: 'completed', result: { fromDate: '2026-10-01', toDate: null, retiredPeriods: 120, createdPeriods: 60, keptDates: [] }, errorCode: null };
    show();
    expect(screen.getByRole('status')).toHaveTextContent('Approved: 120 periods retired, 60 created');
    await vi.waitFor(() => expect(world.invalidated).toEqual([{ tenantId: 'tenant-a', entityType: 'unit_period_grain' }]));
  });

  it('names the refusal of a failed job; the request stays waiting', () => {
    world.job = { id: 'job-1', state: 'failed', result: null, errorCode: 'CADENCE_DAY_APPROVED' };
    show();
    expect(screen.getByRole('status')).toHaveTextContent('The approval was not applied');
  });
});
