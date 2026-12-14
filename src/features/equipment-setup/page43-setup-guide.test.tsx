import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { EquipmentReadinessView } from '@/api/v2/types/equipment-readiness';
import { actAs } from '@/test/acting-user';
import { EquipmentSetupPage } from './equipment-setup-page';
import { EquipmentSetupPhasePage } from './setup-phase-page';

const unitId = '10000000-0000-4000-8000-000000000001';
const summary = vi.hoisted(() => ({ state: 'ok' as 'ok' | 'error' | 'loading', refetch: vi.fn() }));

const records = vi.hoisted(() => ({ connectionId: null as string | null, planId: null as string | null }));
vi.mock('@/features/ux-kit/use-shows-sites', async () => {
  const { siteWordsOf } = await import('@/features/ux-kit/site-words');
  return { useShowsSites: () => false, useSiteWords: () => siteWordsOf(false) };
});
vi.mock('./use-step-records', () => ({ useMqttConnectionId: () => records.connectionId, useUnitPlanId: () => records.planId }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Dubai', loading: false }) }));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
vi.mock('@/features/master-data/api/use-record-queries', () => ({
  useRecordLookup: (source: { path: string }) => ({
    items: source.path === '/units' ? [{ id: '10000000-0000-4000-8000-000000000001', code: 'Extruder1', name: 'HDPE Extruder 1' }] : [{ id: '10000000-0000-4000-8000-000000000002', code: 'HD5502', name: 'HDPE film grade' }],
    isLoading: false,
    isPending: false,
    isError: false,
    complete: true,
  }),
}));
vi.mock('@/features/master-data/api/use-master-data-summary', () => ({
  useMasterDataSummary: () => ({
    data: summary.state === 'ok' ? { units: 2, assets: 2, products: 3, rcaTemplates: 0, rcaCauses: 8, verificationChecklists: 0 } : undefined,
    isLoading: summary.state === 'loading',
    isError: summary.state === 'error',
    error: new Error('refused'),
    refetch: summary.refetch,
  }),
}));
const readiness: EquipmentReadinessView = {
  tenantId: 'tenant-a', unitId, productId: null, operatingMode: 'normal', from: '2026-11-12T20:00:00.000Z', to: '2026-11-13T20:00:00.000Z', asOf: '2026-11-13T20:00:00.000Z',
  checks: [{ id: 'profile', stepId: 'profiles', label: 'Approved profile coverage', status: 'ready', detail: 'Approved profile covers the full window.', coverage: 1 }],
};
vi.mock('@/api/v2/queries/go-live', () => ({ useGoLiveCheck: () => ({ isPending: true, isError: false }), useGoLive: () => ({ isPending: false, isError: false }) }));
vi.mock('@/api/v2/queries/equipment-readiness', () => ({ useEquipmentReadiness: () => ({ data: readiness, isError: false, isFetching: false, refetch: vi.fn() }) }));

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
      </Routes>
    </MemoryRouter>,
  );
const showPhase = (phase: string, unit = '') => show(`/equipment-setup/phase/${phase}${unit ? `?unitId=${unit}` : ''}`);
const stepRow = (id: string) => document.getElementById(`setup-step-${id}`)!.closest('li')!;
const phaseCard = (id: string) => screen.getByTestId(`setup-phase-${id}`);
const chooseUnit = (label: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Open the production unit list' }));
  fireEvent.click(screen.getByRole('option', { name: label }));
};

beforeEach(() => { actAs('SuperAdmin'); summary.state = 'ok'; sessionStorage.clear(); records.connectionId = null; records.planId = null; });
afterEach(() => { actAs('SuperAdmin'); });

describe('page 43 setup guide: landing', () => {
  it('header: the eyebrow "Configuration" and the title "Setup guide", no breadcrumb, no title help', () => {
    show();
    const heading = screen.getByRole('heading', { level: 1, name: 'Setup guide' });
    expect(heading.previousElementSibling).toHaveTextContent('Configuration');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^About / })).toBeNull();
    expect(document.title.startsWith('Configuration · Setup guide')).toBe(true);
  });

  it('header: the unit select top right reads "No unit chosen"; a unit writes unitId, shows "Check readiness" and moves the phase links; "No unit chosen" removes it', () => {
    show();
    const field = screen.getByRole('combobox', { name: 'Production unit' });
    expect(field.closest('header')).not.toBeNull();
    expect(field).toHaveAttribute('placeholder', 'No unit chosen');
    expect(screen.queryByRole('button', { name: 'Check readiness' })).toBeNull();
    chooseUnit('HDPE Extruder 1 · Extruder1');
    expect(screen.getByTestId('location')).toHaveTextContent(`/equipment-setup?unitId=${unitId}`);
    const check = screen.getByRole('button', { name: 'Check readiness' });
    expect(check.closest('header')).not.toBeNull();
    expect(check).toHaveClass('bg-surface-raised');
    expect(phaseCard('rules')).toHaveAttribute('href', `/equipment-setup/phase/rules?unitId=${unitId}`);
    chooseUnit('No unit chosen');
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/equipment-setup$/);
  });

  it('plant records: six KPI cards (label, icon, value) that open their lists, for master-data administrators; an error replaces them', () => {
    const { unmount } = show();
    const card = screen.getByRole('region', { name: 'Plant records' });
    const tiles = within(card).getAllByTestId(/^plant-records-/);
    expect(tiles.map((tile) => `${tile.querySelector('span')?.textContent}${within(tile).getByTestId('kpi-card-value').textContent}`)).toEqual(['Production units2', 'Assets2', 'Products3', 'RCA templates0', 'Cause library8', 'Verification checklists0']);
    expect(tiles.map((tile) => tile.getAttribute('href'))).toEqual(['/master-data/units', '/master-data/assets', '/master-data/products', '/master-data/rca/templates', '/master-data/rca/causes', '/master-data/rca/checklists']);
    unmount();
    summary.state = 'error';
    const second = show();
    const failed = screen.getByRole('region', { name: 'Plant records' });
    expect(within(failed).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(within(failed).queryAllByTestId(/^plant-records-/)).toHaveLength(0);
    second.unmount();
    actAs('manager_approver');
    show();
    expect(screen.queryByRole('region', { name: 'Plant records' })).toBeNull();
  });

  it('phase cards: number and name in order; with a unit the state comes from its checks, a phase no check covers shows its step count', () => {
    show(`/equipment-setup?unitId=${unitId}`);
    const nav = screen.getByRole('navigation', { name: 'Setup phases' });
    expect(within(nav).getAllByTestId('setup-phase-title').map((title) => title.textContent)).toEqual(['Define the equipment', 'Define production rules', 'Connect the data', 'Validate inputs', 'Complete the first production period', 'Review the results']);
    // the chosen unit's checks cover only Profiles and production rates, and it passed
    const rules = within(phaseCard('rules')).getByLabelText('Phase state');
    expect(rules).toHaveTextContent('Ready');
    expect(rules.querySelector('[data-tone]')).toHaveAttribute('data-tone', 'success');
    expect(within(phaseCard('validation')).getByLabelText('Phase state')).toHaveTextContent('1 step');
    // nothing the checks hold back: no Continue
    expect(screen.queryByTestId('setup-continue')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });
});

describe('page 43 setup guide: phase sub page', () => {
  it('title "Setup guide › 2 · Define production rules", the parent a link keeping the unit; the unit top right; no steppers', () => {
    showPhase('rules', unitId);
    expect(screen.getByRole('heading', { level: 1, name: '2 · Define production rules' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Setup guide');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', `/equipment-setup?unitId=${unitId}`);
    expect(screen.getByRole('combobox', { name: 'Production unit' }).closest('header')).not.toBeNull();
    expect(screen.queryByRole('link', { name: /Previous|Next/ })).toBeNull();
    fireEvent.click(screen.getByTestId('page-parent'));
    expect(screen.getByTestId('location')).toHaveTextContent(`/equipment-setup?unitId=${unitId}`);
  });

  it('steps card: the phase\'s steps in order, one row each with one button at the row end', () => {
    showPhase('rules', unitId);
    const steps = screen.getByRole('list', { name: 'Define production rules steps' });
    expect(within(steps).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(expect.arrayContaining(['Codes & rules', 'Stop and plan policy', 'Shift calendar and crews', 'Profiles and production rates']));
    expect(document.getElementById('setup-step-plant')).toBeNull();
    expect(within(stepRow('profiles')).getByLabelText('Readiness check')).toHaveTextContent('Passed');
    expect(within(stepRow('finance')).getAllByRole('link')).toHaveLength(1);
  });

  it('no expand controls and no disclosures in the steps card', () => {
    showPhase('equipment');
    expect(screen.queryByRole('button', { name: 'Expand all' })).toBeNull();
    expect(document.querySelector('details')).toBeNull();
  });

  it('step buttons: small grey page buttons; without a unit the first plant-level step is the primary one', () => {
    showPhase('equipment');
    const steps = screen.getByRole('list', { name: 'Define the equipment steps' });
    const plant = within(stepRow('plant')).getByRole('link', { name: 'Go to Organizations & plants' });
    expect(plant).toHaveAttribute('data-next-step');
    expect(plant).toHaveAttribute('href', '/setup/plants');
    expect(steps.querySelectorAll('[data-next-step]')).toHaveLength(1);
    const unit = within(stepRow('unit')).getByRole('link', { name: 'Go to Production units' });
    expect(unit).toHaveClass('bg-surface-raised');
    expect(unit.querySelector('[data-exit-glyph]')).toBeNull();
  });

  it('disabled step: the button is disabled and described by the short reason (its hover); no help dialog', () => {
    actAs('manager_approver');
    showPhase('equipment');
    const button = within(stepRow('plant')).getByRole('button', { name: 'Go to Organizations & plants' });
    expect(button).toBeDisabled();
    expect(document.getElementById(button.getAttribute('aria-describedby')!)).toHaveTextContent('Your role cannot open this page.');
    expect(button).toHaveAttribute('title', 'Your role cannot open this page.');
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('disabled step (UI review 43.1): for a manager approver Organizations & plants and Production units are disabled; Plant hierarchy opens', () => {
    actAs('manager_approver');
    showPhase('equipment');
    const disabled = ['plant', 'plant-settings', 'hierarchy', 'unit', 'assets', 'products'].filter((id) => within(stepRow(id)).queryByText('Your role cannot open this page.'));
    expect(disabled).toEqual(['plant', 'unit']);
    expect(within(stepRow('assets')).getByRole('link', { name: 'Go to Assets' })).toHaveAttribute('href', '/master-data/assets');
    expect(within(stepRow('hierarchy')).getByRole('link', { name: 'Go to Plant hierarchy' })).toHaveAttribute('href', '/setup/hierarchy');
  });

  it('page links (UI review 43.1): a production accountant opens Codes & rules but not the Failure dictionary', () => {
    actAs('production_accountant');
    showPhase('rules');
    expect(within(stepRow('codes')).getByRole('link', { name: 'Go to Codes & rules' })).toBeInTheDocument();
    expect(within(stepRow('failures')).queryByRole('link', { name: 'Go to Failure dictionary' })).toBeNull();
    expect(within(stepRow('impact')).getByRole('link', { name: 'Go to Unit impact rules' })).toBeInTheDocument();
  });

  it('S5: once the connection and the plan exist, the connection and the first period open them, with what is left on hover', async () => {
    const info = async (id: string) => {
      act(() => document.getElementById(`setup-step-${id}`)!.focus());
      return screen.findByTestId('setup-step-info');
    };
    showPhase('connection', unitId);
    expect(within(stepRow('connection')).getByRole('link', { name: 'Go to Connectivity' })).toHaveAttribute('href', '/connectivity');
    expect(await info('connection')).toHaveTextContent('Open the saved connection to see its last messages.');
    cleanup();
    records.connectionId = 'conn-1';
    records.planId = 'plan-1';
    showPhase('connection', unitId);
    expect(within(stepRow('connection')).getByRole('link', { name: 'Go to Connectivity' })).toHaveAttribute('href', '/connectivity/connections/conn-1');
    expect(await info('connection')).toHaveTextContent('Its page shows the last PLA and downtime messages.');
    cleanup();
    showPhase('first-run', unitId);
    expect(within(stepRow('period')).getByRole('link')).toHaveAttribute('href', '/planning/plans/plan-1');
    expect(await info('period')).toHaveTextContent('Open one of its generated periods.');
  });

  it('optional step without a check: a neutral "Optional" badge', () => {
    showPhase('rules');
    expect(within(stepRow('impact')).getByText('Optional').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
  });

  it('Validate inputs: the go-live step opens this sub page; the Go live card follows the steps, no empty Readiness card', () => {
    showPhase('validation', unitId);
    expect(within(stepRow('go-live')).getByRole('link')).toHaveAttribute('href', `/equipment-setup/phase/validation?unitId=${unitId}`);
    expect(screen.getByTestId('go-live-card')).toBeInTheDocument();
    // no readiness check reads this phase: no Readiness card (the rules phase has one)
    expect(screen.queryByRole('region', { name: 'Readiness' })).toBeNull();
    cleanup();
    showPhase('rules', unitId);
    expect(screen.getByRole('region', { name: 'Readiness' })).toBeInTheDocument();
  });

  it('no "?" on any card; no code or role names on the page', () => {
    for (const phase of ['connection', 'validation', 'first-run']) {
      const { unmount } = showPhase(phase, unitId);
      expect(screen.queryAllByRole('button', { name: /^About / })).toHaveLength(0);
      expect(document.body.textContent).not.toMatch(/payload signal|CONNACK|backend|SuperAdmin/);
      unmount();
    }
  });
});
