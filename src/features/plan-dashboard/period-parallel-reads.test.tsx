import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { installPage10Server, renderPage10, type Page10Server } from './page10-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PeriodPage } = await import('./period-page');

let server: Page10Server;
const paths = () => server.calls.map((url) => url.pathname);
const called = (suffix: string) => paths().some((path) => path.endsWith(suffix));

/** Profiling 8 Dec: the period page's reads that need no earlier answer start with the reconciliation, not after it. */
describe('period page — independent reads run in parallel (P7 perf B)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks for the waterfall and both code libraries while the reconciliation is still unanswered', async () => {
    server.reconciliation = () => new Promise<Response>(() => undefined) as unknown as Response;
    renderPage10(<PeriodPage />, '/plans/plan1/periods/p29');
    await waitFor(() => expect(called('/reconciliation')).toBe(true));
    await waitFor(() => {
      expect(called('/reports/waterfall')).toBe(true);
      expect(called('/reason-codes')).toBe(true);
      expect(called('/impact-codes')).toBe(true);
    });
    expect(called('/accounting')).toBe(false);
  });

  it('leaves the waterfall to the Reconciliation tab, and asks for it once there', async () => {
    renderPage10(<PeriodPage />, '/plans/plan1/periods/p29/history');
    await screen.findByTestId('period-detail');
    await waitFor(() => expect(called('/reason-codes')).toBe(true));
    expect(called('/reports/waterfall')).toBe(false);
  });

  it('reads the waterfall once when its panel mounts on the same choice', async () => {
    renderPage10(<PeriodPage />, '/plans/plan1/periods/p29');
    await screen.findByTestId('loss-statement');
    await waitFor(() => expect(called('/reports/waterfall')).toBe(true));
    expect(paths().filter((path) => path.endsWith('/reports/waterfall'))).toHaveLength(1);
  });
});
