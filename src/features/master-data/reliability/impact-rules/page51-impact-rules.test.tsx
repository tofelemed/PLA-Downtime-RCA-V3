import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { APPROVAL_RULE, impactRulesHelp } from './impact-rules-help';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/labels/use-user-names', () => ({
  useUserNames: () => ({ nameOf: (id: string | null) => ({ farid: 'Farid', reza: 'Reza' })[id ?? ''] ?? 'Former user' }),
}));

const { UnitImpactRulesPage } = await import('./unit-impact-rules-page');

const PUMP = { id: 'a1', code: 'P-101', name: 'Feed pump', unitId: 'u1', assetType: 'Pump', retiredAt: null, rowVersion: 1 };
const SPARE = { id: 'a2', code: 'P-101B', name: 'Spare feed pump', unitId: 'u1', assetType: 'Pump', retiredAt: null, rowVersion: 1 };
const base: UnitImpactRuleView = {
  id: 'r1', unitId: 'u1', assetId: 'a1', mode: 'full_stop', fraction: null, standbyAssetId: null, takeoverSeconds: 0, reason: 'one of two trains',
  version: 1, state: 'approved', effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, createdBy: 'farid', approvedBy: 'reza', approvedAt: '2026-10-17T06:42:00.000Z',
  rowVersion: 1, createdAt: '2026-10-17T00:00:00.000Z', updatedAt: '2026-10-17T00:00:00.000Z', inForce: true,
};
const RULES: UnitImpactRuleView[] = [
  base,
  { ...base, id: 'r2', state: 'draft', mode: 'fractional', fraction: '0.25', standbyAssetId: 'a2', takeoverSeconds: 60, approvedBy: null, approvedAt: null, inForce: false },
  { ...base, id: 'r3', state: 'retired', inForce: false },
  { ...base, id: 'r4', selfDecided: true, createdBy: 'reza' },
];

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/assets')) return jsonResponse(200, listPage([PUMP, SPARE]));
  if (path.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'u1', code: 'EXT-1', name: 'Extruder 1', rowVersion: 1 }]));
  if (path.endsWith('/unit-impact-rules')) return jsonResponse(200, listPage(RULES));
  return undefined;
}

const setWidth = (wide: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width: 640px') ? wide : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, onchange: null, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false }));

const show = (path = '/master-data/unit-impact-rules') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <UnitImpactRulesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const audits = async (table: HTMLElement) => (await within(table).findAllByTestId('impact-rule-state')).map((cell) => cell.getAttribute('title'));

// Page 51 (owner D24) on the CPA standard (owner 14 Dec 2026): Production rules › Unit impact rules — one card, columns by
// role, one value per cell, the audit line on hover (Ask 51.3), phone, help
describe('page 51 · Unit impact rules', () => {
  beforeEach(() => {
    actAs('manager_approver');
    setWidth(true);
    stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: "Configuration" and "Production rules"; the unit filter and "Add rule" in the Rules card head, not in the header', () => {
    show();
    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('Configuration')).toBeInTheDocument();
    expect(within(banner).getByRole('heading', { level: 1, name: 'Production rules' })).toBeInTheDocument();
    const card = screen.getByTestId('impact-rules-card');
    expect(within(card).getByRole('combobox', { name: 'Unit' })).toHaveAttribute('placeholder', 'All units');
    expect(within(card).getByTestId('impact-rule-new')).toBeInTheDocument();
    expect(within(banner).queryByTestId('impact-rule-new')).toBeNull();
  });

  it('columns: code and name apart, Actions for approvers only; no Unit column with one unit chosen', async () => {
    const manager = show();
    const table = await screen.findByRole('table', { name: 'Unit impact rules' });
    await within(table).findAllByTestId('impact-rule-row');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Asset', 'Name', 'Unit', 'Impact', 'Standby', 'Takeover', 'Why', 'Effective', 'State', 'Actions']);
    manager.unmount();
    actAs('reliability_engineer');
    const writer = show('/master-data/unit-impact-rules?unitId=u1');
    const own = await screen.findByRole('table', { name: 'Unit impact rules' });
    await within(own).findAllByTestId('impact-rule-row');
    expect(within(own).queryByRole('columnheader', { name: 'Actions' })).toBeNull();
    expect(within(own).queryByRole('columnheader', { name: 'Unit' })).toBeNull();
    expect(screen.getByTestId('impact-rule-new')).toBeInTheDocument();
    writer.unmount();
    actAs('production_accountant');
    show();
    await screen.findByRole('table', { name: 'Unit impact rules' });
    expect(screen.queryByTestId('impact-rule-new')).toBeNull();
  });

  it('cells: the standby code with its name on hover, its takeover apart, "No standby", "From …", no arrow and no ISO date', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Unit impact rules' });
    expect(await within(table).findByText('P-101B')).toHaveAttribute('title', 'Spare feed pump');
    expect(within(table).getAllByText('Feed pump').length).toBeGreaterThan(0);
    expect(within(table).getAllByText('No standby').length).toBeGreaterThan(0);
    expect(within(table).getAllByText(/^From 17 Oct \d\d:\d\d$/).length).toBeGreaterThan(0);
    expect(table.textContent).not.toContain('→');
    expect(table.textContent).not.toContain('2026-10-17');
    expect(table.textContent).toContain('Partial: 25 % of the rate');
  });

  it('audit line on hover (Ask 51.3, X-4): who drafted, who approved and when; the draft names its author; the self-approval badge; "In force"', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Unit impact rules' });
    const lines = await audits(table);
    expect(lines[0]).toMatch(/^Version 1 · drafted by Farid · approved by Reza, 17 Oct \d\d:\d\d$/);
    expect(lines[1]).toBe('Version 1 · drafted by Farid');
    expect(within(table).getByText('Self-approved (SuperAdmin)')).toBeInTheDocument();
    expect(within(table).getAllByTestId('in-force')).toHaveLength(2);
    expect(within(table).queryByText(/drafted by/)).toBeNull();
  });

  // UI review 51.4: each fact once: "In force" takes the state badge's place; an approved rule not in force keeps "Approved"
  it('state cell: an in-force rule shows "In force" and no "Approved"; a future approved rule shows "Approved"', async () => {
    const future = { ...base, id: 'r5', assetId: 'a2', effectiveFrom: '2099-01-01T00:00:00.000Z', inForce: false };
    stubV2Fetch((call) => (call.url.pathname.endsWith('/unit-impact-rules') ? jsonResponse(200, listPage([base, future])) : reply(call)));
    show();
    const table = await screen.findByRole('table', { name: 'Unit impact rules' });
    const [current, later] = await within(table).findAllByTestId('impact-rule-state');
    expect(within(current).getByTestId('in-force')).toHaveTextContent('In force');
    expect(within(current).queryByText('Approved')).toBeNull();
    expect(current.getAttribute('title')).toContain('approved by Reza');
    expect(within(later).getByText('Approved')).toBeInTheDocument();
    expect(within(later).queryByTestId('in-force')).toBeNull();
  });

  // UI review 51.6: short cells keep one line
  it('columns: the Unit and the "No standby" cells do not wrap', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Unit impact rules' });
    await within(table).findAllByTestId('impact-rule-row');
    const headers = within(table).getAllByRole('columnheader').map((h) => h.textContent);
    const firstRow = within(table).getAllByRole('row')[1];
    const unitCell = within(firstRow).getAllByRole('cell')[headers.indexOf('Unit')];
    expect(unitCell.className).toMatch(/whitespace-nowrap/);
    expect(within(table).getAllByText('No standby')[0]).toHaveClass('whitespace-nowrap');
  });

  it('below 640 px the unit filter stays in the card head, with no band summary', () => {
    setWidth(false);
    show();
    expect(within(screen.getByTestId('impact-rules-card')).getByRole('combobox', { name: 'Unit' })).toBeInTheDocument();
    expect(screen.queryByTestId('band-summary')).toBeNull();
  });

  it('a reader reads "Retired — kept as history" on the State cell\'s hover', async () => {
    actAs('production_accountant');
    show();
    const table = await screen.findByRole('table', { name: 'Unit impact rules' });
    expect((await audits(table)).some((line) => line?.endsWith('Retired — kept as history'))).toBe(true);
  });

  it('phone: one stacked column with the facts of the row', async () => {
    setWidth(false);
    show();
    const table = await screen.findByRole('table', { name: 'Unit impact rules' });
    const first = (await within(table).findAllByTestId('impact-rule-stacked'))[0];
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    expect(first).toHaveTextContent('P-101');
    expect(first).toHaveTextContent('Feed pump');
    expect(first).toHaveTextContent('one of two trains');
    expect(within(first).getByTestId('impact-rule-state').getAttribute('title')).toContain('drafted by Farid');
  });

  it('help: one "?" at the head\'s end, the impact words and the approval rule only, equivalent downtime, no "server"', () => {
    show();
    expect(within(screen.getByTestId('impact-rules-card')).getAllByRole('button', { name: /^About this card: / }).map((b) => b.getAttribute('aria-label'))).toEqual(['About this card: Rules']);
    const help = impactRulesHelp();
    expect(help.title).toBe('About unit impact rules');
    expect(help.sections.map((section) => section.heading)).toEqual(['Impact on the unit', 'Approval']);
    const text = JSON.stringify(help);
    expect(text).toContain(APPROVAL_RULE);
    expect(text).toContain('equivalent downtime');
    expect(text).not.toMatch(/server/i);
  });
});
