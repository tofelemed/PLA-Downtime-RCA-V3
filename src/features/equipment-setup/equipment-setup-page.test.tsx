import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { EquipmentSetupPage } from './equipment-setup-page';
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

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
const show = (path = '/equipment-setup') => render(<MemoryRouter initialEntries={[path]}><Location /><EquipmentSetupPage /></MemoryRouter>);
const stepRow = (id: string) => document.getElementById(`setup-step-${id}`)!.closest('li')!;
const goTo = (id: string) => within(stepRow(id)).getByRole('link', { name: `Go to ${setupStep(id).page}` });
const phaseOfStep = (id: string) => setupStep(id).phase;
/** Each step is shown in its own phase view (page 43 ruling 6). */
const showStep = (id: string, unit = '') => show(`/equipment-setup?${unit ? `unitId=${unit}&` : ''}phase=${phaseOfStep(id)}`);

beforeEach(() => { actAs('SuperAdmin'); vi.stubGlobal('fetch', vi.fn()); });
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

describe('equipment setup guide page', () => {
  it('shows all twenty-nine guide steps in order (the setup sequence of 10 Dec 2026), one phase at a time, with no journey controls', () => {
    const titles: string[] = [];
    for (const phase of SETUP_PHASES) {
      const { unmount } = show(`/equipment-setup?phase=${phase.id}`);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      titles.push(...within(screen.getByRole('list', { name: `${phase.title} steps` })).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent ?? ''));
      expect(screen.queryByText(/Exit guide|Next setup step|Start equipment setup/)).toBeNull();
      unmount();
    }
    expect(titles).toEqual(GUIDE_STEPS.map((step) => step.title));
    // User management is a "Next:" link of the save dialogs only (Administration), not a guide step
    expect(SETUP_STEPS.filter((step) => step.nextOnly).map((step) => step.id)).toEqual(['users']);
    expect(GUIDE_STEPS.map((step) => step.id)).toEqual([
      'plant', 'plant-settings', 'hierarchy', 'unit', 'assets', 'products', 'plant-flow', 'codes', 'failures', 'stop-policy', 'impact', 'standby', 'calendar', 'profiles', 'cadence',
      'finance', 'rca-templates', 'rca-causes', 'rca-checklists', 'connection', 'signals', 'state', 'authority', 'telemetry', 'go-live', 'plan', 'events', 'period', 'analysis',
    ]);
    expect(SETUP_PHASES.flatMap((phase) => SETUP_STEPS.filter((step) => step.phase === phase.id))).toEqual(SETUP_STEPS);
    showStep('impact');
    expect(within(stepRow('impact')).getByText('Optional')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('links every step straight to its page, with the related pages beside it', () => {
    for (const step of GUIDE_STEPS) {
      const { unmount } = showStep(step.id);
      expect(goTo(step.id)).toHaveAttribute('href', step.to({ unitId: '' }));
      unmount();
    }
    const signals = showStep('signals');
    expect(goTo('signals')).toHaveAttribute('href', '/connectivity');
    expect(within(stepRow('signals')).getByText(/Open the saved connection, then its Signals tab/)).toBeInTheDocument();
    signals.unmount();
    const analysis = showStep('analysis');
    expect(within(stepRow('analysis')).getByRole('link', { name: setupStep('analysis').related![0].label })).toHaveAttribute('href', '/pla-analytics');
    analysis.unmount();
    showStep('codes');
    fireEvent.click(goTo('codes'));
    expect(screen.getByTestId('location')).toHaveTextContent('/master-data/codes-rules');
  });

  it('fills unit deep links from the chosen unit and keeps it in the URL', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Open the production unit list' }));
    fireEvent.click(screen.getByRole('option', { name: 'Extruder A · EXT-A' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/equipment-setup?unitId=unit-a');
    expect(goTo('unit')).toHaveAttribute('href', '/master-data/units/unit-a');
  });

  it('reads a shared unit from the URL', () => {
    const { unmount } = showStep('impact', 'unit-a');
    expect(screen.getByRole('combobox', { name: 'Production unit' })).toHaveAttribute('placeholder', 'Extruder A · EXT-A');
    expect(goTo('impact')).toHaveAttribute('href', '/master-data/unit-impact-rules?unitId=unit-a');
    expect(goTo('stop-policy')).toHaveAttribute('href', '/master-data/stop-policy?unitId=unit-a');
    unmount();
    showStep('state', 'unit-a');
    expect(goTo('state')).toHaveAttribute('href', '/master-data/unit-state?unitId=unit-a');
    expect(goTo('authority')).toHaveAttribute('href', '/connectivity/source-authority?unitId=unit-a');
  });

  it('disables a step the role cannot open and explains why', () => {
    actAs('viewer'); show();
    expect(within(stepRow('unit')).queryByRole('link')).toBeNull();
    expect(within(stepRow('unit')).getByRole('button', { name: `Go to ${setupStep('unit').page}` })).toBeDisabled();
    expect(within(stepRow('unit')).getByText('Your role cannot open this page.')).toBeInTheDocument();
  });

  it('no longer puts a setup bar on the other pages', () => {
    const layout = readFileSync(join(__dirname, '../../components/Layout.tsx'), 'utf8');
    expect(layout).not.toMatch(/SetupJourneyBar|EquipmentSetupProvider/);
  });

  it('has no header description, unit hint, phase captions or footer note; the guide’s rules are in the steps card’s help', () => {
    show();
    expect(screen.queryByText(/Set up a production unit in /)).toBeNull();
    expect(screen.queryByText(/Choose a unit to open it directly/)).toBeNull();
    expect(screen.queryByText(/Opening a page from this guide does not save/)).toBeNull();
    for (const phase of SETUP_PHASES) expect(screen.queryByText(phase.description)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `About this card: ${SETUP_PHASES[0].title}` }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Set up a production unit in 6 phases and 29 steps.');
    expect(dialog).toHaveTextContent(SETUP_PHASES[0].description);
  });
});
