import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { CodeDetailView } from '@/api/v2/types/codes-admin';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CodeCreateDialog } = await import('./code-create-dialog');

const CREATED: CodeDetailView = {
  id: 'r9', library: 'reason', code: 'ELEC', name: 'Electrical', description: null, parentId: null, path: 'r9', level: 0, version: 1, rowVersion: 1,
  effectiveFrom: null, effectiveTo: null, active: true,
};
const COST_CODE = { ...CREATED, id: 'i1', library: 'impact', code: 'MAINT', name: 'Maintenance' };
const list = (items: unknown[]) => ({ items, nextCursor: null, asOf: '2026-12-10T00:00:00Z', scope: { tenantId: 'tenant-a' } });

let calls: V2Call[];
const posted = () => calls.find((call) => call.method === 'POST')?.body as Record<string, unknown> | undefined;

function show(library: 'reason-codes' | 'impact-codes') {
  calls = [];
  stubV2Fetch((call) => {
    calls.push(call);
    if (call.method === 'POST') return jsonResponse(201, CREATED);
    if (call.url.pathname === '/api/v2/impact-codes') return jsonResponse(200, list([COST_CODE]));
    return jsonResponse(200, list([]));
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter>
        <CodeCreateDialog library={library} parentId={null} onClose={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return screen.getByTestId('code-create-dialog');
}

const fill = (dialog: HTMLElement, label: RegExp, value: string) => fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
/** owner 14 Dec 2026: the dialog is a step form, Code → Details */
const next = (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));

beforeEach(() => actAs('SuperAdmin'));
afterEach(() => vi.unstubAllGlobals());

// B2 (owner 10 Dec 2026): the create dialog shows every field the edit form has, and the server already accepts
describe('new code: every classification field at create', () => {
  it('a reason code: description, category and the three classification defaults are sent with the create', async () => {
    const dialog = show('reason-codes');
    fill(dialog, /^Name/, 'Electrical');
    fill(dialog, /^Gateway code/, 'ELEC');
    next(dialog);
    fill(dialog, /^Description/, 'Electrical faults');
    fill(dialog, /^Category/, 'reason');
    fill(dialog, /^Default OEE component/, 'availability');
    fill(dialog, /^Default schedule class/, 'unplanned');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: /Maintenance/ })).toBeInTheDocument());
    fill(dialog, /^Default cost code/, 'i1');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(posted()).toBeDefined());
    expect(posted()).toEqual({
      code: 'ELEC', name: 'Electrical', parentId: null, description: 'Electrical faults', category: 'reason',
      defaultOeeComponent: 'availability', defaultScheduleClass: 'unplanned', defaultImpactCodeId: 'i1',
    });
  });

  it('a cost code: description and category, no classification defaults (the library refuses them)', async () => {
    const dialog = show('impact-codes');
    fill(dialog, /^Name/, 'Maintenance');
    fill(dialog, /^Gateway code/, 'MAINT');
    next(dialog);
    expect(within(dialog).queryByLabelText(/^Default OEE component/)).toBeNull();
    fill(dialog, /^Description/, 'Planned maintenance');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(posted()).toBeDefined());
    expect(posted()).toEqual({ code: 'MAINT', name: 'Maintenance', description: 'Planned maintenance', category: null });
  });
});

// B5 (owner 10 Dec 2026): the code is the key the MQTT gateway matches on, shown as "Gateway code", proposed from the name
describe('new code: the gateway code', () => {
  const codeField = (dialog: HTMLElement) => within(dialog).getByLabelText(/^Gateway code/) as HTMLInputElement;

  it('is proposed from the name and follows it while untouched', () => {
    const dialog = show('reason-codes');
    fill(dialog, /^Name/, 'Electrical trip');
    expect(codeField(dialog).value).toBe('ELECTRICAL-TRIP');
    fill(dialog, /^Name/, 'Electrical trip 2');
    expect(codeField(dialog).value).toBe('ELECTRICAL-TRIP-2');
  });

  it('a code the user typed stays when the name changes', () => {
    const dialog = show('reason-codes');
    fill(dialog, /^Name/, 'Electrical trip');
    fill(dialog, /^Gateway code/, 'ELEC-TRIP');
    fill(dialog, /^Name/, 'Electrical trip, feeder');
    expect(codeField(dialog).value).toBe('ELEC-TRIP');
  });
});
