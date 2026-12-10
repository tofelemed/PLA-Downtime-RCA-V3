import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CodeAliasesPanel } = await import('./code-aliases-panel');

const ALIAS = { id: 'a1', field: 'unit', sourceCode: 'DRY1', targetCode: 'Dryer1', createdAt: '2026-11-03T10:00:00Z', createdBy: null };

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'u1', code: 'Extruder1', name: 'Extruder 1' }]));
  if (path.endsWith('/connections/c1/code-aliases') && call.method === 'POST') return jsonResponse(201, { ...ALIAS, id: 'a2', ...call.body });
  if (path.endsWith('/connections/c1/code-aliases')) return jsonResponse(200, { items: [ALIAS] });
  if (call.method === 'DELETE') return new Response(null, { status: 204 });
  return undefined;
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter>
        <CodeAliasesPanel connectionId="c1" />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Code aliases tab (P3 3.10)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('binds gateway unit EXT1 to Extruder1', async () => {
    const calls = stubV2Fetch(reply);
    actAs('SuperAdmin');
    const user = userEvent.setup();
    show();
    expect(await screen.findByText('DRY1')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Field'), 'unit');
    await user.type(screen.getByLabelText('Gateway code'), 'EXT1');
    await screen.findByRole('option', { name: 'Extruder 1 · Extruder1' });
    await user.selectOptions(screen.getByLabelText('Traverse Forge code'), 'Extruder1');
    await user.click(screen.getByRole('button', { name: 'Add alias' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const post = calls.filter((call) => call.method === 'POST' && call.url.pathname === '/api/v2/connections/c1/code-aliases').at(-1);
    expect(post?.body).toEqual({ field: 'unit', sourceCode: 'EXT1', targetCode: 'Extruder1' });
  });

  it('removes an alias by its id', async () => {
    const calls = stubV2Fetch(reply);
    actAs('SuperAdmin');
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'Remove unit alias DRY1' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true));
    expect(calls.find((call) => call.method === 'DELETE')?.url.pathname).toBe('/api/v2/connections/c1/code-aliases/a1');
  });

  it('a refusal on a connection that is not a gateway says so in words', async () => {
    stubV2Fetch((call) => {
      if (call.url.pathname.endsWith('/connections/c1/code-aliases') && call.method === 'POST') {
        return jsonResponse(422, { code: 'ALIAS_CONNECTION_NOT_GATEWAY', message: 'Code aliases apply only to an MQTT gateway connection' });
      }
      return reply(call);
    });
    actAs('SuperAdmin');
    const user = userEvent.setup();
    show();
    await user.selectOptions(await screen.findByLabelText('Field'), 'shift');
    await user.type(screen.getByLabelText('Gateway code'), 'A');
    await user.type(screen.getByLabelText('Traverse Forge code'), 'Shift A');
    await user.click(screen.getByRole('button', { name: 'Add alias' }));
    expect(await screen.findByText('Code aliases apply only to MQTT gateway connections')).toBeInTheDocument();
    expect(screen.queryByText('ALIAS_CONNECTION_NOT_GATEWAY')).not.toBeInTheDocument();
  });

  it('a shift alias takes the shift name as text', async () => {
    stubV2Fetch(reply);
    actAs('SuperAdmin');
    const user = userEvent.setup();
    show();
    await user.selectOptions(await screen.findByLabelText('Field'), 'shift');
    expect(screen.getByLabelText('Traverse Forge code').tagName).toBe('INPUT');
  });
});
