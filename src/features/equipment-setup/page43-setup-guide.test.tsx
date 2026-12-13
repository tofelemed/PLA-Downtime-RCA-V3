import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { EquipmentReadinessView } from '@/api/v2/types/equipment-readiness';
import { actAs } from '@/test/acting-user';
import { EquipmentSetupPage } from './equipment-setup-page';

const unitId = '10000000-0000-4000-8000-000000000001';
const summary = vi.hoisted(() => ({ state: 'ok' as 'ok' | 'error' | 'loading', refetch: vi.fn() }));
let wide = true;
vi.mock('@/features/ux-kit/use-media-query', () => ({ useMediaQuery: (query: string, fallback: boolean) => (query === '(min-width: 640px)' ? wide : fallback) }));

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
vi.mock('@/api/v2/queries/equipment-readiness', () => ({ useEquipmentReadiness: () => ({ data: readiness, isError: false, isFetching: false, refetch: vi.fn() }) }));

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
const show = (path = '/equipment-setup') => render(<MemoryRouter initialEntries={[path]}><Location /><EquipmentSetupPage /></MemoryRouter>);
const stepRow = (id: string) => document.getElementById(`setup-step-${id}`)!.closest('li')!;
const band = () => screen.getByRole('group', { name: 'Guide scope' });
const chooseUnit = (label: string) => {
  fireEvent.click(within(band()).getByRole('button', { name: 'Open the production unit list' }));
  fireEvent.click(screen.getByRole('option', { name: label }));
};

beforeEach(() => { actAs('SuperAdmin'); summary.state = 'ok'; wide = true; sessionStorage.clear(); records.connectionId = null; records.planId = null; });
afterEach(() => { actAs('SuperAdmin'); });

describe('page 43 setup guide', () => {
  it('header: the eyebrow "Configuration" and the title, no breadcrumb, no title help', () => {
    show();
    const heading = screen.getByRole('heading', { level: 1, name: 'Equipment setup guide' });
    expect(heading.previousElementSibling).toHaveTextContent('Configuration');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('button', { name: /About Equipment setup guide/ })).toBeNull();
    expect(document.title.startsWith('Configuration · Equipment setup guide')).toBe(true);
  });

  it('band: the unit selector reads "No unit chosen"; choosing a unit writes unitId and fills the unit links; "No unit chosen" removes it', () => {
    show();
    const field = within(band()).getByRole('combobox', { name: 'Production unit' });
    expect(field).toHaveAttribute('placeholder', 'No unit chosen');
    expect(screen.queryByText('Production unit (optional)')).toBeNull();
    chooseUnit('HDPE Extruder 1 · Extruder1');
    expect(screen.getByTestId('location')).toHaveTextContent(`/equipment-setup?unitId=${unitId}`);
    expect(within(stepRow('unit')).getByRole('link', { name: 'Go to Production units' })).toHaveAttribute('href', `/master-data/units/${unitId}`);
    chooseUnit('No unit chosen');
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/equipment-setup$/);
  });

  it('no unit, no line 2: no product, operating mode or Pending approvals', () => {
    show();
    expect(screen.queryByRole('combobox', { name: 'Product grade' })).toBeNull();
    expect(screen.queryByLabelText('Operating mode')).toBeNull();
    expect(screen.queryByRole('link', { name: /Pending approvals/ })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Readiness checks' })).toBeNull();
  });

  it('band at 390 (UI review 43.2): with no unit the one field stays and nothing folds; with a unit the band folds into its summary', () => {
    wide = false;
    const { unmount } = show();
    expect(within(band()).getByRole('combobox', { name: 'Production unit' })).toBeInTheDocument();
    expect(screen.queryByTestId('band-summary')).toBeNull();
    unmount();
    show(`/equipment-setup?unitId=${unitId}`);
    expect(screen.getByTestId('band-summary')).toHaveTextContent('HDPE Extruder 1 · Extruder1');
  });

  it('pending approvals: at the band end with a unit, for a role that reaches the inbox only', () => {
    actAs('manager_approver');
    const { unmount } = show(`/equipment-setup?unitId=${unitId}`);
    const link = within(band()).getByRole('link', { name: /Pending approvals/ });
    expect(link).toHaveAttribute('href', '/approvals');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(band()).getByRole('combobox', { name: 'Product grade' })).toBeInTheDocument();
    unmount();
    actAs('master_data_admin');
    show(`/equipment-setup?unitId=${unitId}`);
    expect(within(band()).queryByRole('link', { name: /Pending approvals/ })).toBeNull();
  });

  it('plant records: six tiles that open their lists, for master-data administrators; an error replaces them', () => {
    const { unmount } = show();
    const card = screen.getByRole('region', { name: 'Plant records' });
    const tiles = within(card).getAllByTestId(/^plant-records-/);
    expect(tiles.map((tile) => tile.textContent?.replace(/List$/, ''))).toEqual(['Production units2', 'Assets2', 'Products3', 'RCA templates0', 'Cause library8', 'Verification checklists0']);
    const paths = tiles.map((tile) => within(tile).getByRole('link').getAttribute('href'));
    expect(paths).toEqual(['/master-data/units', '/master-data/assets', '/master-data/products', '/master-data/rca/templates', '/master-data/rca/causes', '/master-data/rca/checklists']);
    // UI review 43.3: each title reserves two lines, so the six values share one line at every width
    expect(tiles.map((tile) => tile.querySelector('[data-title-lines="2"]'))).not.toContain(null);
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

  it('phase views: six phases, the first current; one phase shows; the views keep the unit; no foot strip', () => {
    show(`/equipment-setup?unitId=${unitId}&phase=rules`);
    const views = screen.getByRole('navigation', { name: 'Setup phases' });
    expect(within(views).getAllByRole('link').map((link) => link.textContent)).toEqual(['Define the equipment', 'Define production rules', 'Connect the data', 'Validate inputs', 'Complete the first production period', 'Review the results']);
    expect(within(views).getByRole('link', { name: 'Define production rules' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(expect.arrayContaining(['Codes & rules', 'Stop and plan policy', 'Shift calendar and crews', 'Profiles and production rates']));
    expect(document.getElementById('setup-step-plant')).toBeNull();
    expect(within(views).getByRole('link', { name: 'Connect the data' }).getAttribute('href')).toBe(`/equipment-setup?unitId=${unitId}&phase=connection`);
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('filter race review: a unit chosen just before a phase link is clicked is kept on that phase', () => {
    show('/equipment-setup?phase=rules');
    fireEvent.click(within(band()).getByRole('button', { name: 'Open the production unit list' }));
    const option = screen.getByRole('option', { name: 'HDPE Extruder 1 · Extruder1' });
    act(() => {
      fireEvent.click(option);
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Setup phases' })).getByRole('link', { name: 'Connect the data' }));
    });
    const address = new URL(screen.getByTestId('location').textContent ?? '', 'http://x');
    expect(address.searchParams.get('phase')).toBe('connection');
    expect(address.searchParams.get('unitId')).toBe(unitId);
  });

  it('the first phase is the default; no phase has a "Next" link', () => {
    const { unmount } = show();
    expect(within(screen.getByRole('navigation', { name: 'Setup phases' })).getByRole('link', { name: 'Define the equipment' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('7 steps')).toBeInTheDocument();
    unmount();
    show('/equipment-setup?phase=analysis');
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('no expand controls and no disclosures in the steps card', () => {
    show();
    expect(screen.queryByRole('button', { name: 'Expand all' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Collapse all' })).toBeNull();
    expect(document.querySelector('details')).toBeNull();
  });

  it('step links: outlined page links with the exit glyph, related links flat, no primary button', () => {
    show();
    const steps = screen.getByRole('list', { name: 'Define the equipment steps' });
    expect(steps.querySelector('.bg-primary')).toBeNull();
    const link = within(stepRow('plant')).getByRole('link', { name: 'Go to Organizations & plants' });
    expect(link).toHaveTextContent('Organizations & plants');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(link).toHaveAttribute('href', '/setup/plants');
    const related = within(stepRow('unit')).getByRole('link', { name: 'Create production unit' });
    expect(related).toHaveAttribute('href', '/master-data/units/new');
    expect(related.querySelector('[data-exit-glyph]')).not.toBeNull();
  });

  it('disabled step: the button is disabled and described by the short reason; the long sentence lives in the help', () => {
    actAs('manager_approver');
    show();
    const button = within(stepRow('plant')).getByRole('button', { name: 'Go to Organizations & plants' });
    expect(button).toBeDisabled();
    expect(document.getElementById(button.getAttribute('aria-describedby')!)).toHaveTextContent('Your role cannot open this page.');
    expect(within(stepRow('unit')).queryByRole('link', { name: 'Create production unit' })).toBeNull();
    expect(screen.queryByText(/ask a permitted user to do this step/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Define the equipment' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/ask a permitted user to do this step/);
  });

  it('disabled step (UI review 43.1): for a manager approver Organizations & plants and Production units are disabled; Plant hierarchy opens', () => {
    actAs('manager_approver');
    show();
    const disabled = ['plant', 'plant-settings', 'hierarchy', 'unit', 'assets', 'products'].filter((id) => within(stepRow(id)).queryByText('Your role cannot open this page.'));
    expect(disabled).toEqual(['plant', 'unit']);
    expect(within(stepRow('assets')).getByRole('link', { name: 'Go to Assets' })).toHaveAttribute('href', '/master-data/assets');
    expect(within(stepRow('hierarchy')).getByRole('link', { name: 'Go to Plant hierarchy' })).toHaveAttribute('href', '/setup/hierarchy');
    expect(within(stepRow('products')).getByRole('link', { name: 'Go to Products' })).toBeInTheDocument();
  });

  it('page links (UI review 43.1): a production accountant opens Codes & rules but not the Failure dictionary', () => {
    actAs('production_accountant');
    show('/equipment-setup?phase=rules');
    expect(within(stepRow('codes')).getByRole('link', { name: 'Go to Codes & rules' })).toBeInTheDocument();
    expect(within(stepRow('failures')).queryByRole('link', { name: 'Go to Failure dictionary' })).toBeNull();
    expect(within(stepRow('stop-policy')).getByRole('link', { name: 'Go to Stop and plan policy' })).toBeInTheDocument();
    expect(within(stepRow('impact')).getByRole('link', { name: 'Go to Unit impact rules' })).toBeInTheDocument();
  });

  it('S5: once the connection and the plan exist, the connection and the first period open them, with what is left', () => {
    show(`/equipment-setup?unitId=${unitId}&phase=connection`);
    expect(within(stepRow('connection')).getByRole('link', { name: 'Go to Connectivity' })).toHaveAttribute('href', '/connectivity');
    expect(stepRow('connection')).toHaveTextContent('Open the saved connection to see its last messages.');
    cleanup();
    records.connectionId = 'conn-1';
    records.planId = 'plan-1';
    show(`/equipment-setup?unitId=${unitId}&phase=connection`);
    expect(within(stepRow('connection')).getByRole('link', { name: 'Go to Connectivity' })).toHaveAttribute('href', '/connectivity/connections/conn-1');
    expect(stepRow('connection')).toHaveTextContent('Its page shows the last PLA and downtime messages.');
    expect(stepRow('connection')).not.toHaveTextContent('Open the saved connection');
    cleanup();
    show(`/equipment-setup?unitId=${unitId}&phase=first-run`);
    const period = within(stepRow('period')).getAllByRole('link').find((link) => link.getAttribute('href') === '/planning/plans/plan-1');
    expect(period).toBeTruthy();
    expect(stepRow('period')).toHaveTextContent('Open one of its generated periods.');
  });

  it('optional step: a neutral badge', () => {
    show('/equipment-setup?phase=rules');
    expect(within(stepRow('impact')).getByText('Optional').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
  });

  it('one help per card: plant records, the steps card and readiness with a unit; no toggletips', () => {
    show(`/equipment-setup?unitId=${unitId}&phase=connection`);
    const helps = screen.getAllByRole('button', { name: /^About this card: / }).map((button) => button.getAttribute('aria-label'));
    expect(helps).toEqual(['About this card: Plant records', 'About this card: Readiness checks', 'About this card: Connect the data']);
    expect(screen.queryByRole('button', { name: /^About (?!this card)/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Connect the data' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('About the setup steps');
    expect(dialog).toHaveTextContent('published to the broker by the data engineering team');
    expect(dialog).toHaveTextContent('subscribes');
  });

  it('words: no code or role names on the page', () => {
    for (const phase of ['connection', 'validation', 'first-run']) {
      const { unmount } = show(`/equipment-setup?phase=${phase}`);
      expect(document.body.textContent).not.toMatch(/payload signal|CONNACK|backend|SuperAdmin/);
      unmount();
    }
  });

  it('the step badge is named "Readiness check"', () => {
    show(`/equipment-setup?unitId=${unitId}&phase=rules`);
    expect(within(stepRow('profiles')).getByLabelText('Readiness check')).toHaveTextContent('Passed');
  });
});
