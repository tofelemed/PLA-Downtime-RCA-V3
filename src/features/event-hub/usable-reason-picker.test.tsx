import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureV2Session } from '@/api/v2/config';
import type { CodeView } from '@/api/v2/types/codes-admin';
import { EventHubEnvContext, type EventHubEnv } from './use-event-hub-env';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { ReasonCodeSelect } = await import('./components/reason-code-select');

const code = (id: string, parentId: string | null = null, active = true) =>
  ({ id, library: 'reason', code: id.toUpperCase(), name: `${id} name`, description: null, parentId, path: id, level: parentId ? 1 : 0, version: 1, rowVersion: 1, effectiveFrom: null, effectiveTo: null, active }) as CodeView;

const LIBRARY = [code('mech'), code('mech-vibration', 'mech'), code('mech-old', 'mech', false), code('mech-new', 'mech')];
const ENV: EventHubEnv = {
  tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, reasonCodes: LIBRARY, allReasonCodes: LIBRARY,
  unitName: () => 'Extruder1', reasonName: () => '—',
};
const START = '2026-11-03T04:30:00.000Z';

let urls: string[] = [];
beforeAll(() => {
  // cmdk and Radix measure and scroll; jsdom has neither
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => undefined;
});
beforeEach(() => {
  urls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      urls.push(url);
      const body = { items: [code('mech-vibration', 'mech')], nextCursor: null, asOf: START, scope: {} };
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());

const renderSelect = (value = '') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EventHubEnvContext.Provider value={ENV}>
        <ReasonCodeSelect id="reason" value={value} onChange={() => undefined} usableAt={START} />
      </EventHubEnvContext.Provider>
    </QueryClientProvider>,
  );

/** P7 7.6 (D-P7-5): the event's reason picker asks the server which codes are usable at the stop start. */
describe('reason picker narrowed to usable codes (7.6)', () => {
  it('asks reason-codes with usableAt = the event start and offers only MECH-VIBRATION under its group', async () => {
    renderSelect();
    await waitFor(() => expect(urls.some((url) => url.includes('/reason-codes') && url.includes(`usableAt=${encodeURIComponent(START)}`))).toBe(true));
    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => expect(screen.getByText('MECH-VIBRATION')).toBeTruthy());
    expect(screen.queryByText('MECH-NEW')).toBeNull();
    expect(screen.queryByText('MECH-OLD')).toBeNull();
  });

  it('a stored retired code keeps its name on the closed picker', () => {
    renderSelect('mech-old');
    expect(screen.getByRole('combobox').textContent).toContain('mech-old name · MECH-OLD (retired)');
  });
});
