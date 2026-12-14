import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { EquipmentSetupPage } from './equipment-setup-page';
import { EquipmentSetupPhasePage } from './setup-phase-page';
import { GUIDE_STEPS, SETUP_PHASES, SETUP_STEPS, setupStep } from './setup-steps';

vi.mock('@/features/ux-kit/use-shows-sites', async () => {
  const { siteWordsOf } = await import('@/features/ux-kit/site-words');
  return { useShowsSites: () => false, useSiteWords: () => siteWordsOf(false) };
});
vi.mock('./use-step-records', () => ({ useMqttConnectionId: () => null, useUnitPlanId: () => null }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Dubai', loading: false }) }));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
vi.mock('@/features/master-data/api/use-record-queries', () => ({
  useRecordLookup: (source: { path: string }) => ({ items: source.path === '/units' ? [{ id: 'unit-a', code: 'EXT-A', name: 'Extruder A' }] : [], isLoading: false, isPending: false, isError: false, complete: true }),
}));
vi.mock('@/features/master-data/api/use-master-data-summary', () => ({ useMasterDataSummary: () => ({ data: undefined, isLoading: true, isError: false, refetch: vi.fn() }) }));
vi.mock('@/api/v2/queries/equipment-readiness', () => ({ useEquipmentReadiness: () => ({ data: undefined, isError: false, isFetching: false, refetch: vi.fn() }) }));
vi.mock('@/api/v2/queries/go-live', () => ({ useGoLiveCheck: () => ({ isPending: true, isError: false }), useGoLive: () => ({ isPending: false, isError: false }) }));

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
const show = (path = '/equipment-setup') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Location />
      <Routes>
        <Route path="/equipment-setup" element={<EquipmentSetupPage />} />
        <Route path="/equipment-setup/phase/:phaseKey" element={<EquipmentSetupPhasePage />} />
        <Route path="*" element={<p>Other page</p>} />
      </Routes>
    </MemoryRouter>,
  );
const stepRow = (id: string) => document.getElementById(`setup-step-${id}`)!.closest('li')!;
const goTo = (id: string) => within(stepRow(id)).getByRole('link', { name: `Go to ${setupStep(id).page}` });
/** Each step is shown on its own phase's sub page (owner 14 Dec 2026). */
const showStep = (id: string, unit = '') => show(`/equipment-setup/phase/${setupStep(id).phase}${unit ? `?unitId=${unit}` : ''}`);

beforeEach(() => { actAs('SuperAdmin'); vi.stubGlobal('fetch', vi.fn()); });
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

describe('equipment setup guide: landing', () => {
  it('the six phases as cards in order, each a whole-card link to its sub page; no step list and no readiness table', () => {
    show();
    const cards = within(screen.getByRole('navigation', { name: 'Setup phases' })).getAllByRole('link');
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(SETUP_PHASES.map((phase) => `/equipment-setup/phase/${phase.id}`));
    expect(cards.map((card) => card.getAttribute('title'))).toEqual(SETUP_PHASES.map((phase) => phase.description));
    expect(document.getElementById('setup-step-plant')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Check readiness' })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('without a unit: the step counts as states, "Continue" opens the phase of the first plant-level step', () => {
    show();
    expect(within(screen.getByTestId('setup-phase-equipment')).getByLabelText('Phase state')).toHaveTextContent('7 steps');
    const next = screen.getByTestId('setup-continue');
    expect(next).toHaveTextContent('Continue: Organizations and plants');
    expect(next).toHaveAttribute('href', '/equipment-setup/phase/equipment');
    expect(screen.getByTestId('setup-phase-equipment')).toHaveClass('border-primary');
  });

  it('a role that cannot open the plant pages continues at the first plant-level step it can do', () => {
    actAs('manager_approver');
    show();
    expect(screen.getByTestId('setup-continue')).not.toHaveTextContent('Organizations and plants');
  });

  it('a card click keeps the unit chosen just before it (filter race review)', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Open the production unit list' }));
    const option = screen.getByRole('option', { name: 'Extruder A · EXT-A' });
    act(() => {
      fireEvent.click(option);
      fireEvent.click(screen.getByTestId('setup-phase-rules'));
    });
    expect(screen.getByTestId('location')).toHaveTextContent('/equipment-setup/phase/rules?unitId=unit-a');
  });

  it('old links: ?phase= and #phase open that phase, keeping the unit', () => {
    const first = show('/equipment-setup?unitId=unit-a&phase=connection');
    expect(screen.getByTestId('location')).toHaveTextContent('/equipment-setup/phase/connection?unitId=unit-a');
    first.unmount();
    show('/equipment-setup#rules');
    expect(screen.getByTestId('location')).toHaveTextContent('/equipment-setup/phase/rules');
  });

  it('no longer puts a setup bar on the other pages', () => {
    const layout = readFileSync(join(__dirname, '../../components/Layout.tsx'), 'utf8');
    expect(layout).not.toMatch(/SetupJourneyBar|EquipmentSetupProvider/);
  });

  it('has no header description, unit hint, phase captions, footer note or "?" (owner 14 Dec 2026)', () => {
    show();
    expect(screen.queryByText(/Set up a production unit in /)).toBeNull();
    expect(screen.queryByText(/Choose a unit to open it directly/)).toBeNull();
    for (const phase of SETUP_PHASES) expect(screen.queryByText(phase.description)).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^About / })).toHaveLength(0);
  });
});

describe('equipment setup guide: phase sub pages', () => {
  it('shows all twenty-six guide steps in order, phase by phase, with no journey controls', () => {
    const titles: string[] = [];
    for (const phase of SETUP_PHASES) {
      const { unmount } = show(`/equipment-setup/phase/${phase.id}`);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      titles.push(...within(screen.getByRole('list', { name: `${phase.title} steps` })).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent ?? ''));
      expect(screen.queryByText(/Exit guide|Next setup step|Start equipment setup/)).toBeNull();
      unmount();
    }
    expect(titles).toEqual(GUIDE_STEPS.map((step) => step.title));
    // User management is a "Next:" link of the save dialogs only (Administration), not a guide step
    expect(SETUP_STEPS.filter((step) => step.nextOnly).map((step) => step.id)).toEqual(['users']);
    expect(SETUP_PHASES.flatMap((phase) => SETUP_STEPS.filter((step) => step.phase === phase.id))).toEqual(SETUP_STEPS);
    showStep('impact');
    expect(within(stepRow('impact')).getByText('Optional')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('links every step straight to its page with one button; what is left on hover', async () => {
    for (const step of GUIDE_STEPS) {
      const { unmount } = showStep(step.id);
      expect(goTo(step.id)).toHaveAttribute('href', step.to({ unitId: '' }));
      expect(within(stepRow(step.id)).getAllByRole('link')).toHaveLength(1);
      unmount();
    }
    const connection = showStep('connection');
    act(() => document.getElementById('setup-step-connection')!.focus());
    expect(await screen.findByTestId('setup-step-info')).toHaveTextContent(/Open the saved connection to see its last messages/);
    connection.unmount();
    showStep('codes');
    fireEvent.click(goTo('codes'));
    expect(screen.getByTestId('location')).toHaveTextContent('/master-data/codes-rules');
  });

  it('reads a shared unit from the URL and fills the unit links', () => {
    showStep('impact', 'unit-a');
    expect(screen.getByRole('combobox', { name: 'Production unit' })).toHaveAttribute('placeholder', 'Extruder A · EXT-A');
    expect(goTo('impact')).toHaveAttribute('href', '/master-data/unit-impact-rules?unitId=unit-a');
    expect(goTo('stop-policy')).toHaveAttribute('href', '/master-data/stop-policy?unitId=unit-a');
  });

  it('disables a step the role cannot open and explains why', () => {
    actAs('viewer');
    showStep('unit');
    expect(within(stepRow('unit')).queryByRole('link')).toBeNull();
    expect(within(stepRow('unit')).getByRole('button', { name: `Go to ${setupStep('unit').page}` })).toBeDisabled();
    expect(within(stepRow('unit')).getByText('Your role cannot open this page.')).toBeInTheDocument();
  });

  it('an unknown phase opens the guide, keeping the unit', () => {
    show('/equipment-setup/phase/nope?unitId=unit-a');
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/equipment-setup\?unitId=unit-a$/);
  });
});
