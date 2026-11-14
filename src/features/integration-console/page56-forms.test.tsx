import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { SourceMappingView } from '@/api/v2/types/integration-mappings';
import { capabilitiesOf, type Capabilities } from '@/features/auth/capabilities';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { MQTT_CONNECTION } from './mqtt/mqtt-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
let capabilities: Capabilities = capabilitiesOf(['SuperAdmin']);
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilities }));

const { SourceMappingEditorPage } = await import('./pages/source-mapping-editor-page');
const { SignalEditorPage } = await import('./pages/signal-editor-page');
const { ConnectionEditorPage } = await import('./pages/connection-editor-page');

const RULE = {
  id: 'm1', matchKind: 'exact_path', matchValue: 'Pelletizer1', connectionId: 'c1', sourceSystem: null, targetType: 'unit', targetId: 'u1', precedence: 0, version: 2, isActive: true,
  effectiveFrom: null, effectiveTo: null, description: null, legacyMappingId: null, rowVersion: 1,
} as unknown as SourceMappingView;

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/source-mappings/m1')) return jsonResponse(200, RULE);
  if (path.endsWith('/connections/c1')) return jsonResponse(200, MQTT_CONNECTION);
  if (path.endsWith('/connections')) return jsonResponse(200, listPage([MQTT_CONNECTION]));
  return undefined;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}`}</output>;
}

const BACK = '/connectivity?tab=mappings&kind=exact_path';

/** The titles of the form's titled parts (`FormPart` legends; a date field's own legend is not a part). */
const partsOf = (root: HTMLElement) => Array.from(root.querySelectorAll('legend.float-left')).map((legend) => legend.textContent);

const show = (entry: { pathname: string; state?: unknown }, path: string, page: JSX.Element) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path={path} element={page} />
          <Route path="*" element={<Where />} />
        </Routes>
        <UnsavedChangesDialogHost />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('page 56 — the editor pages', () => {
  beforeEach(() => {
    capabilities = capabilitiesOf(['SuperAdmin']);
    stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('mapping form: Source · Target · Validity · Description, 40 px selects, the guard on Cancel, Cancel back to the list as left', async () => {
    show({ pathname: '/connectivity/mappings/m1', state: { from: BACK } }, '/connectivity/mappings/:mappingId', <SourceMappingEditorPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Mapping rule' })).toBeInTheDocument();
    const band = await screen.findByRole('group', { name: 'Mapping rule' });
    expect(within(band).getByRole('link', { name: 'Source mappings' })).toHaveAttribute('href', BACK);
    await screen.findByTestId('mapping-value');
    expect(partsOf(screen.getByTestId('mapping-editor-page'))).toEqual(['Source', 'Target', 'Validity', 'Description']);
    for (const select of screen.getAllByRole('combobox')) if (select.tagName === 'SELECT') expect(select.className).toContain('h-10');
    fireEvent.change(screen.getByTestId('mapping-value'), { target: { value: 'Pelletizer2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Leave this page?');
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    fireEvent.change(screen.getByTestId('mapping-value'), { target: { value: 'Pelletizer1' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    });
    expect(await screen.findByTestId('where')).toHaveTextContent(BACK);
  });

  it('signal editor: "New signal", the band with its connection and "Signals ↗", four titled parts, the guard', async () => {
    show({ pathname: '/connectivity/connections/c1/signals/new' }, '/connectivity/connections/:connectionId/signals/new', <SignalEditorPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'New signal' })).toBeInTheDocument();
    const band = screen.getByRole('group', { name: 'Connection' });
    expect(await within(band).findByText('Lab')).toBeInTheDocument();
    expect(within(band).getByRole('link', { name: 'Signals' })).toHaveAttribute('href', '/connectivity/connections/c1?tab=signals');
    expect(partsOf(screen.getByTestId('signal-editor'))).toEqual(['Signal', 'Measurement', 'Plausibility', 'Validity']);
    fireEvent.change(screen.getByTestId('signal-name'), { target: { value: 'EXT1 throughput' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Leave this page?');
  });

  it('refusal words: a role that passes the gate but may not write reads the SuperAdmin rule', () => {
    capabilities = { ...capabilitiesOf(['SuperAdmin']), canWriteIntegration: false };
    show({ pathname: '/connectivity/connections/new' }, '/connectivity/connections/new', <ConnectionEditorPage />);
    expect(screen.getByText('Only a SuperAdmin changes connections.')).toBeInTheDocument();
  });
});
