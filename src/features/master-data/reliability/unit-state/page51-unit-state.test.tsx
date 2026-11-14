import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { UnitStateMappingView } from '@/api/v2/types/reliability';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { coverageHelp, COVERAGE_INFO, MAPPING_INFO, mappingVersionsHelp, NEW_VERSION_TEXT } from './unit-state-help';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { UnitStatePage } = await import('./unit-state-page');

const MAPPING: UnitStateMappingView = {
  id: 'm1', unitId: 'u1', signalId: 's1', version: 1, rules: [{ match: 'RUN', state: 'running' }],
  thresholds: { stopBelow: 5, reducedBelow: 40, hysteresis: 2, ratedValue: 60, stopState: 'internal_stop' } as UnitStateMappingView['thresholds'],
  expectedIntervalSeconds: 10, jitterSeconds: 2, staleAfterIntervals: 3, isHeartbeat: true, staleAfterSeconds: 32, notes: null,
  effectiveFrom: '2026-10-01T00:00:00Z', effectiveTo: null,
};
const SIGNAL = { id: 's1', connectionId: 'c1', name: 'Line state', sourceKey: 'L1.STATE', sourceBinding: {}, unitId: 'u1', assetId: null, productId: null, semanticType: 'state', version: 1 };

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/unit-state-mappings')) return jsonResponse(200, listPage([MAPPING]));
  if (path.endsWith('/signals')) return jsonResponse(200, listPage([SIGNAL]));
  return undefined;
}

const show = (path = '/master-data/unit-state?unitId=u1') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <UnitStatePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

// Page 51 (owner D24): Unit state — band, the versions table with the hidden values (Ask 51.6), roles, helps
describe('page 51 · Unit state', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('band: the unit field reads "Choose a unit"; without a unit only the empty card', () => {
    show('/master-data/unit-state');
    expect(within(screen.getByTestId('unit-state-band')).getByRole('combobox', { name: 'Unit' })).toHaveAttribute('placeholder', 'Choose a unit');
    expect(screen.getByText('Choose a unit to see its state mapping and coverage.')).toBeInTheDocument();
    expect(screen.queryByTestId('mapping-versions')).toBeNull();
  });

  it('versions table: signal and tag, rules with the analog line, staleness with its detail, "In force", "Not stated"', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'State mapping versions' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Version', 'Signal', 'Signal value → state', 'Staleness', 'From', 'Until', 'Notes']);
    expect(await within(table).findByText('Line state')).toBeInTheDocument();
    expect(within(table).getByText('L1.STATE')).toBeInTheDocument();
    expect(within(table).getByText('RUN → Running')).toBeInTheDocument();
    expect(within(table).getByText(/^Analog: stopped below 5 · reduced below 40/)).toBeInTheDocument();
    expect(within(table).getByText(/^Stale after/)).toBeInTheDocument();
    expect(within(table).getByText(/jitter .* · 3 intervals · heartbeat$/)).toBeInTheDocument();
    expect(within(table).getByText('In force')).toBeInTheDocument();
    expect(within(table).getByText('Not stated')).toBeInTheDocument();
  });

  it('roles (Ask 51.2): an integration admin records; a production engineer reads without the button', async () => {
    actAs('integration_admin');
    const writer = show();
    expect(await screen.findByRole('button', { name: /New mapping version/ })).toBeInTheDocument();
    writer.unmount();
    actAs('production_engineer');
    show();
    await screen.findByRole('table', { name: 'State mapping versions' });
    expect(screen.queryByRole('button', { name: /New mapping version/ })).toBeNull();
  });

  it('cards: one help each; no "Provisional"; helps keep today\'s sentences', async () => {
    show();
    await screen.findByRole('table', { name: 'State mapping versions' });
    expect(screen.getAllByRole('button', { name: /^About this card: / }).map((b) => b.getAttribute('aria-label'))).toEqual(['About this card: Mapping versions', 'About this card: Coverage']);
    expect(document.body).not.toHaveTextContent('Provisional');
    const mapping = JSON.stringify(mappingVersionsHelp());
    expect(mapping).toContain(MAPPING_INFO);
    expect(mapping).toContain(NEW_VERSION_TEXT);
    expect(JSON.stringify(coverageHelp('06:00'))).toContain(COVERAGE_INFO);
    expect(JSON.stringify(coverageHelp('06:00'))).toContain('Each production day runs from 06:00');
    expect(`${mapping}${JSON.stringify(coverageHelp(null))}`).not.toMatch(/server|upsert|pilot/i);
  });
});
