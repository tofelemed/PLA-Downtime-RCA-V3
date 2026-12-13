import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';
import { approvalItem } from '@/test/approval-item';

const header = vi.hoisted(() => ({ unitId: null as string | null }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({
  usePlantSelection: () => ({ selection: header.unitId ? { unit: { id: header.unitId } } : null }),
}));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'UTC' }) }));
const { ApprovalInboxPanel } = await import('./approval-inbox-panel');

let inboxUrls: URL[];
let client: QueryClient;
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const page = () => <QueryClientProvider client={client}><MemoryRouter initialEntries={['/my-queue?tab=approve']}><ApprovalInboxPanel /></MemoryRouter></QueryClientProvider>;

beforeEach(() => {
  actAs('SuperAdmin', 'author');
  inboxUrls = [];
  header.unitId = null;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const parsed = new URL(url);
    if (parsed.pathname.endsWith('/approval-inbox')) inboxUrls.push(parsed);
    return json({ items: [approvalItem()], nextCursor: null, asOf: '2026-12-13T00:00:00Z', scope: { tenantId: 'tenant-a' } });
  }));
});
afterEach(() => { client.clear(); vi.unstubAllGlobals(); });

describe('pending approvals follow the header unit', () => {
  it('asks for the whole plant without a header unit', async () => {
    render(page());
    await waitFor(() => expect(inboxUrls).toHaveLength(1));
    expect(inboxUrls[0].searchParams.has('unitId')).toBe(false);
    expect(inboxUrls[0].searchParams.get('decidable')).toBe('true');
  });

  it('asks for the header unit, and again on change without a reload', async () => {
    header.unitId = 'unit-a';
    const view = render(page());
    await waitFor(() => expect(inboxUrls.at(-1)?.searchParams.get('unitId')).toBe('unit-a'));
    header.unitId = 'unit-b';
    view.rerender(page());
    await waitFor(() => expect(inboxUrls.at(-1)?.searchParams.get('unitId')).toBe('unit-b'));
    expect(screen.getByTestId('approval-inbox')).toBeTruthy();
  });
});
