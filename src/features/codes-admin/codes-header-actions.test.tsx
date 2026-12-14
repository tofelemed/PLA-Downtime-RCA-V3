import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CodesAdminPage } = await import('./codes-admin-page');
const { CodeMappingsTab } = await import('./codes/code-mappings-tab');

const show = (node: JSX.Element, path = '/master-data/codes-rules') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={node} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const header = () => screen.getByRole('banner');

/** The mapping preview the open "Effect" card reads (page 50 ruling 21). */
const PREVIEW = { codeId: 'reason-1', from: '2026-10-15T00:00:00Z', to: '2026-11-14T00:00:00Z', proposed: {}, events: 0, current: { scheduleClass: {}, oeeComponent: {} }, wouldDiffer: { scheduleClass: 0, oeeComponent: 0 } };
const previewOr = (call: V2Call, other: Response | undefined) => (call.url.pathname.endsWith('/mapping-preview') ? jsonResponse(200, PREVIEW) : other);

// SETUP_UX_FIXES Phase 4 → page 50 ruling 7: the add action of a list sits in its card head, the form in a dialog
describe('Codes & rules add actions', () => {
  let reply: (call: V2Call) => Response | undefined;
  beforeEach(() => {
    actAs('SuperAdmin');
    toast.mockReset();
    reply = (call) => previewOr(call, undefined);
    stubV2Fetch((call) => reply(call));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('"New code" is at the right end of the Code libraries card head and opens the create dialog (owner 14 Dec 2026)', async () => {
    show(<CodesAdminPage />);
    expect(within(header()).queryByTestId('code-new')).toBeNull();
    fireEvent.click(within(screen.getByTestId('code-library-card')).getByTestId('code-new'));
    expect(await screen.findByTestId('code-create-dialog')).toBeInTheDocument();
  });

  it('"New rule" is at the right end of the Rules card head on the Rules tab, "New code" is not', () => {
    show(<CodesAdminPage />, '/master-data/codes-rules?tab=rules');
    expect(within(header()).queryByTestId('rule-new')).toBeNull();
    expect(within(screen.getByTestId('rules-card')).getByTestId('rule-new')).toBeInTheDocument();
    expect(screen.queryByTestId('code-new')).toBeNull();
  });

  it('a viewer gets the Read-only hint and neither add action', () => {
    actAs('viewer');
    show(<CodesAdminPage />);
    expect(within(header()).getByTestId('read-only-hint')).toBeInTheDocument();
    expect(screen.queryByTestId('code-new')).toBeNull();
  });

  it('"Add mapping" opens the form in a dialog; a saved version closes it with a toast', async () => {
    reply = (call) => (call.method === 'POST' ? jsonResponse(201, { id: 'm1' }) : previewOr(call, undefined));
    show(<CodeMappingsTab reasonId="reason-1" active />);
    expect(screen.queryByTestId('mr-kind')).toBeNull();
    fireEvent.click(screen.getByTestId('mapping-new'));
    const dialog = await screen.findByTestId('mapping-dialog');
    fireEvent.change(within(dialog).getByLabelText('Mapping'), { target: { value: 'reason_to_oee' } });
    fireEvent.change(within(dialog).getByLabelText('Default'), { target: { value: 'availability' } });
    fireEvent.click(within(dialog).getByTestId('mr-save'));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ title: 'Default mapping saved as the next version' }));
    await waitFor(() => expect(screen.queryByTestId('mapping-dialog')).toBeNull());
  });

  it('a refused mapping is the red alert inside the dialog, which stays open', async () => {
    reply = (call) => (call.method === 'POST' ? jsonResponse(409, errorBody('CONFLICT', 'Already the default')) : previewOr(call, undefined));
    show(<CodeMappingsTab reasonId="reason-1" active />);
    fireEvent.click(screen.getByTestId('mapping-new'));
    const dialog = await screen.findByTestId('mapping-dialog');
    fireEvent.change(within(dialog).getByLabelText('Default'), { target: { value: 'planned' } });
    fireEvent.click(within(dialog).getByTestId('mr-save'));
    expect(await within(dialog).findByTestId('save-failure-alert')).toBeInTheDocument();
    expect(screen.getByTestId('mapping-dialog')).toBe(dialog);
  });

  it('a retired code offers no "Add mapping"', () => {
    show(<CodeMappingsTab reasonId="reason-1" active={false} />);
    expect(screen.queryByTestId('mapping-new')).toBeNull();
  });
});
