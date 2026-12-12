import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { capabilitiesOf, type Capabilities } from '@/features/auth/capabilities';
import { UnsavedChangesDialogHost } from '@/features/ux-kit/unsaved-changes-dialog-host';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { MQTT_CONNECTION } from './mqtt/mqtt-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
let capabilities: Capabilities = capabilitiesOf(['SuperAdmin']);
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilities }));

const { ConnectionEditorPage } = await import('./pages/connection-editor-page');

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/connections/c1')) return jsonResponse(200, MQTT_CONNECTION);
  if (path.endsWith('/connections')) return jsonResponse(200, listPage([MQTT_CONNECTION]));
  return undefined;
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}`}</output>;
}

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

  it('refusal words: a role that passes the gate but may not write reads the SuperAdmin rule', () => {
    capabilities = { ...capabilitiesOf(['SuperAdmin']), canWriteIntegration: false };
    show({ pathname: '/connectivity/connections/new' }, '/connectivity/connections/new', <ConnectionEditorPage />);
    expect(screen.getByText('Only a SuperAdmin changes connections.')).toBeInTheDocument();
  });
});
