import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { CodeDetailView, CodeMappingPreviewView, CodeMappingRuleView, CodeVersionView } from '@/api/v2/types/codes-admin';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/labels/use-user-names', () => ({
  useUserNames: () => ({ nameOf: (id: string | null) => (id === 'bahram' ? 'Bahram' : id === 'reza' ? 'Reza' : 'Former user') }),
}));

const { CodeDetailPage } = await import('./codes/code-detail-page');

const show = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/master-data/codes-rules/:library/:codeId" element={<CodeDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const ELEC: CodeDetailView = {
  id: 'elec', library: 'reason', code: 'ELEC-TRIP', name: 'Electrical trip', description: null, parentId: 'electrical', path: 'electrical.elec', level: 1, version: 2,
  rowVersion: 2, effectiveFrom: '2026-10-12T03:00:00Z', effectiveTo: null, active: true, category: 'Electrical',
  defaults: { oeeComponent: 'availability', scheduleClass: 'unplanned', impactCodeId: null },
};
const ELECTRICAL: CodeDetailView = { ...ELEC, id: 'electrical', code: 'ELEC', name: 'Electrical', parentId: null, path: 'electrical', level: 0 };
const IMPACT: CodeDetailView = { ...ELEC, id: 'imp', library: 'impact', code: 'IC009', name: 'Unvalued impact', parentId: null, defaults: undefined };

const VERSIONS: CodeVersionView[] = [
  { version: 1, code: 'ELEC-TRIP', name: 'Electrical trip', parentId: 'electrical', snapshot: { name: 'Trip' }, effectiveFrom: '2026-10-12T03:00:00Z', effectiveTo: '2026-11-02T05:45:00Z', createdBy: 'gone', inForce: false },
  { version: 2, code: 'ELEC-TRIP', name: 'Electrical trip', parentId: 'electrical', snapshot: { name: 'Electrical trip' }, effectiveFrom: '2026-11-02T05:45:00Z', effectiveTo: null, createdBy: 'bahram', inForce: true },
];

const MAPPING: CodeMappingRuleView = {
  id: 'm1', ruleKind: 'reason_to_schedule_class', sourceCodeId: 'elec', targetValue: 'unplanned', targetCodeId: null, version: 2,
  effectiveFrom: '2026-11-01T00:00:00Z', effectiveTo: null, createdAt: '2026-11-01T00:00:00Z', createdBy: 'reza', inForce: true,
};

const PREVIEW: CodeMappingPreviewView = {
  codeId: 'elec', from: '2026-10-15T00:00:00Z', to: '2026-11-14T00:00:00Z', proposed: {}, events: 34,
  current: { scheduleClass: { unplanned: 31, null: 3 }, oeeComponent: { availability: 34 } }, wouldDiffer: { scheduleClass: 0, oeeComponent: 0 },
};

let reply: (call: V2Call) => Response | undefined;

function answer(call: V2Call): Response | undefined {
  const path = call.url.pathname;
  if (path.endsWith('/reason-codes/elec')) return jsonResponse(200, ELEC);
  if (path.endsWith('/impact-codes/imp')) return jsonResponse(200, IMPACT);
  if (path.endsWith('/reason-codes/elec/versions')) return jsonResponse(200, VERSIONS);
  if (path.endsWith('/reason-codes/elec/mapping-preview')) return jsonResponse(200, PREVIEW);
  if (path.endsWith('/code-mapping-rules')) return jsonResponse(200, listPage([MAPPING]));
  if (path.endsWith('/reason-codes')) return jsonResponse(200, listPage([ELECTRICAL, ELEC]));
  return undefined;
}

// Page 50 (owner D24; owner 14 Dec 2026): the code page — header, views and actions top right, facts, Edit, Move for writers only, who made a version
describe('page 50 · code page', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    reply = answer;
    stubV2Fetch((call) => reply(call));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: "Codes & failures › Electrical trip · ELEC-TRIP", the parent opening the library; the facts as label and value rows', async () => {
    show('/master-data/codes-rules/reason-codes/elec');
    const banner = screen.getByRole('banner');
    const parent = within(banner).getByTestId('page-parent');
    expect(parent).toHaveTextContent('Codes & failures');
    expect(parent).toHaveAttribute('href', '/master-data/codes-rules?library=reason-codes');
    expect(await within(banner).findByRole('heading', { level: 1, name: 'Electrical trip · ELEC-TRIP' })).toBeInTheDocument();
    expect(screen.queryByTestId('code-band')).toBeNull();
    const facts = await screen.findByTestId('code-part-code');
    expect(facts).toHaveTextContent('Version2');
    await waitFor(() => expect(document.title).toMatch(/^ELEC-TRIP · Reason code/));
  });

  it('views top right: Details · Default mappings · Versions; no foot strip (owner 9 Dec 2026)', async () => {
    show('/master-data/codes-rules/reason-codes/elec');
    const views = await within(screen.getByRole('banner')).findByRole('navigation', { name: 'Views of this code' });
    expect(within(views).getAllByRole('link').map((link) => link.textContent)).toEqual(['Details', 'Default mappings', 'Versions']);
    expect(screen.queryByTestId('code-foot')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('details read first: bento cards, the defaults rule on hover; "Edit" opens the editor with "Not classified" and "No OEE impact"', async () => {
    show('/master-data/codes-rules/reason-codes/elec');
    const defaults = await screen.findByTestId('code-part-defaults');
    expect(defaults.querySelector('dl')).toHaveAttribute('title', expect.stringMatching(/A default mapping in force replaces a value set here/));
    expect(screen.queryByTestId('code-editor')).toBeNull();
    fireEvent.click(within(screen.getByRole('banner')).getByTestId('code-edit'));
    const card = await screen.findByTestId('code-details');
    const legends = within(card).getAllByRole('group').map((group) => group.querySelector('legend')?.textContent);
    expect(legends).toEqual(expect.arrayContaining(['Code', 'Classification defaults', 'Position in the tree']));
    const schedule = within(card).getByTestId('code-schedule');
    expect(within(schedule).getByRole('option', { name: 'Not classified' })).toBeInTheDocument();
    expect(within(schedule).queryByRole('option', { name: 'Unknown' })).toBeNull();
    expect(within(within(card).getByTestId('code-oee')).getByRole('option', { name: 'No OEE impact' })).toBeInTheDocument();
    expect(schedule).toHaveClass('h-8');
    expect(within(card).getByLabelText('Name')).toHaveClass('h-8');
  });

  it('actions top right: "New sub-code", "Retire code…" and "Edit"; the editor\'s foot is Cancel and "Save as version 3"', async () => {
    show('/master-data/codes-rules/reason-codes/elec?edit=1');
    const banner = screen.getByRole('banner');
    expect(await within(banner).findByTestId('code-retire')).toHaveTextContent('Retire code…');
    expect(within(banner).getByTestId('code-new-child')).toBeInTheDocument();
    expect(within(banner).queryByTestId('code-edit')).toBeNull();
    const foot = await screen.findByTestId('code-editor-foot');
    expect(within(foot).queryByTestId('code-retire')).toBeNull();
    expect(within(foot).getByTestId('code-save')).toHaveTextContent('Save as version 3');
    expect(within(foot).getByTestId('code-cancel')).toBeInTheDocument();
  });

  it('move for writers only: a reader reads "Under Electrical" with no Move control; a manager approver gets it', async () => {
    actAs('production_accountant');
    const reader = show('/master-data/codes-rules/reason-codes/elec');
    expect(await screen.findByText('Under Electrical')).toBeInTheDocument();
    expect(screen.queryByTestId('code-move')).toBeNull();
    expect(screen.queryByTestId('code-move-submit')).toBeNull();
    reader.unmount();
    actAs('manager_approver');
    show('/master-data/codes-rules/reason-codes/elec?edit=1');
    expect(await screen.findByTestId('code-move')).toBeInTheDocument();
    expect(screen.getByTestId('code-move-submit')).toBeInTheDocument();
  });

  it('effect: an open card, the count as a fact, "Open events" in its head opening the events of the last 30 days', async () => {
    show('/master-data/codes-rules/reason-codes/elec?tab=mappings');
    const card = await screen.findByTestId('mapping-preview-card');
    expect(within(card).queryByRole('button', { name: 'Effect on the last 30 days' })).toBeNull();
    expect(await within(card).findByTestId('mapping-preview')).toHaveTextContent('Events coded with this reason34');
    const link = within(card).getByRole('link', { name: 'Open events' });
    const url = new URL(link.getAttribute('href') ?? '', 'http://app');
    expect(url.pathname).toBe('/events');
    expect(url.searchParams.get('reasons')).toBe('elec');
    expect(new Date(url.searchParams.get('from') ?? '').toISOString()).toBe(new Date(PREVIEW.from).toISOString());
  });

  it('who: the mapping history and the version history name who saved each version, with the server\'s "In force"', async () => {
    const mappings = show('/master-data/codes-rules/reason-codes/elec?tab=mappings');
    const history = await screen.findByRole('table', { name: 'Default mapping history' });
    expect(await within(history).findByText('Reza')).toBeInTheDocument();
    expect(within(history).getByTestId('in-force')).toBeInTheDocument();
    mappings.unmount();
    show('/master-data/codes-rules/reason-codes/elec?tab=versions');
    const versions = await screen.findByRole('table', { name: 'Versions of ELEC-TRIP' });
    expect(within(versions).getByRole('columnheader', { name: 'By' })).toBeInTheDocument();
    expect(await within(versions).findByText('Bahram')).toBeInTheDocument();
    expect(within(versions).getByText('Former user')).toBeInTheDocument();
    expect(within(versions).getAllByTestId('in-force')).toHaveLength(1);
  });

  it('valuation: a cost code with no rate reads the warning "Not valued" and says cost per hour is a valuation rate; an operator gets no Valuation part', async () => {
    reply = (call) => (call.url.pathname.includes('valuation') ? jsonResponse(200, listPage([])) : answer(call));
    const admin = show('/master-data/codes-rules/impact-codes/imp');
    const badge = await screen.findByTestId('valuation-link');
    expect(badge).toHaveTextContent('Not valued');
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByTestId('valuation-rates-note')).toHaveAttribute('title', 'Cost per hour is a valuation rate of this cost code; each version applies once a second person approves it.');
    expect(screen.queryByRole('link', { name: 'Valuation rates' })).toBeNull();
    expect(screen.queryByLabelText(/Cost per hour/)).toBeNull();
    admin.unmount();
    actAs('operator');
    show('/master-data/codes-rules/impact-codes/imp');
    await screen.findByTestId('code-part-code');
    expect(screen.queryByTestId('code-part-valuation')).toBeNull();
  });

  it('cost per hour (6.5 c1): a finance maintainer sends a cost-code-owned USD/h valuation rate for approval; a reader gets no Add', async () => {
    const posts: V2Call[] = [];
    reply = (call) => {
      if (call.method === 'POST' && call.url.pathname.endsWith('/valuation-rates')) { posts.push(call); return jsonResponse(201, { id: 'vr-1', state: 'draft' }); }
      return call.url.pathname.includes('valuation') ? jsonResponse(200, listPage([])) : answer(call);
    };
    actAs('finance_maintainer');
    const maintainer = show('/master-data/codes-rules/impact-codes/imp');
    fireEvent.click(await screen.findByTestId('cost-per-hour-add'));
    const form = screen.getByTestId('cost-per-hour-form');
    fireEvent.click(within(form).getByTestId('cost-per-hour-save'));
    expect(await within(form).findByText('Enter the cost per hour')).toBeInTheDocument();
    expect(within(form).getByText('Enter the start')).toBeInTheDocument();
    expect(posts).toHaveLength(0);
    fireEvent.change(within(form).getByLabelText(/Cost per hour \(USD\/h\)/), { target: { value: '1250.5' } });
    fireEvent.change(within(form).getByLabelText('Effective from date'), { target: { value: '2026-12-01' } });
    fireEvent.change(within(form).getByLabelText('Effective from time'), { target: { value: '06:00' } });
    fireEvent.click(within(form).getByTestId('cost-per-hour-save'));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].body).toEqual({ impactCodeId: 'imp', basis: 'cost_per_hour', value: '1250.5', currency: 'USD', perUom: 'h', effectiveFrom: expect.stringMatching(/^2026-12-0[01]T/) });
    expect(posts[0].headers.get('Idempotency-Key')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('cost-per-hour-form')).toBeNull());
    maintainer.unmount();
    actAs('production_accountant');
    show('/master-data/codes-rules/impact-codes/imp');
    await screen.findByTestId('valuation-link');
    expect(screen.queryByTestId('cost-per-hour-add')).toBeNull();
  });
});
