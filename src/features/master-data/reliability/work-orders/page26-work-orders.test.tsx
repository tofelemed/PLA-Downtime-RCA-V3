import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { WorkOrderOperationView } from '@/api/v2/types/reliability';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { WorkOrdersPage } = await import('./work-orders-page');

/**
 * Page 26 fixture: HDPE-TRAIN's operation (WO-EXT1-20261017-01 / 0010, 08:10–08:40 Tehran) with its CMMS text, a
 * diagnosis with 45 min waiting for a permit, a running repair without text, and an "other" operation with no asset and
 * no stop. Two active assets. "Now" is 13 Nov 2026, so October times carry no year.
 */
const operation = (patch: Partial<WorkOrderOperationView>): WorkOrderOperationView => ({
  id: 'o', workOrderId: 'WO', operationId: '0010', unitId: 'u1', assetId: 'a1', eventId: 'e1', kind: 'repair', description: null,
  startedAt: '2026-10-17T04:40:00.000Z', endedAt: '2026-10-17T05:10:00.000Z', waitingSeconds: 0, waitingReason: null, source: 'CMMS', ...patch,
});
const OPERATIONS: WorkOrderOperationView[] = [
  operation({ id: 'o1', workOrderId: 'WO-EXT1-20261017-01', description: 'Replace drive coupling' }),
  operation({ id: 'o2', workOrderId: 'WO-EXT2-20261029-03', kind: 'diagnosis', assetId: 'a2', eventId: 'e2', description: 'Inspect gear pump bearing noise', startedAt: '2026-10-29T10:35:00.000Z', endedAt: '2026-10-29T11:50:00.000Z', waitingSeconds: 2700, waitingReason: 'Permit to work' }),
  operation({ id: 'o3', workOrderId: 'WO-EXT2-20261029-03', operationId: '0020', assetId: 'a2', eventId: 'e2', startedAt: '2026-10-29T11:50:00.000Z', endedAt: null }),
  operation({ id: 'o4', workOrderId: 'WO-PEL-20261102-07', kind: 'other', assetId: null, eventId: null, description: 'Clean cutter hub (planned)', startedAt: '2026-11-02T05:30:00.000Z', endedAt: '2026-11-02T07:00:00.000Z' }),
];
const ASSETS = [
  { id: 'a1', code: 'EXT1-Main', name: 'Main drive and gearbox', status: 'active' },
  { id: 'a2', code: 'EXT2-GP', name: 'Gear pump', status: 'active' },
];

let operations: WorkOrderOperationView[];
let reply: (call: V2Call) => Response | undefined;
let calls: V2Call[];

function Location() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

const renderPage = (entry = '/master-data/work-orders') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <WorkOrdersPage />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const table = () => screen.findByRole('table', { name: 'Work-order operations' });
const loaded = async (entry?: string) => {
  renderPage(entry);
  const found = await table();
  await waitFor(() => expect(within(found).getAllByRole('row').length).toBeGreaterThan(1));
  return found;
};
const bodyRows = (found: HTMLElement) => within(found).getAllByRole('row').filter((row) => row.closest('tbody'));
const operationCalls = () => calls.filter((call) => call.method === 'GET' && call.url.pathname.endsWith('/work-order-operations'));
const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-13T08:00:00.000Z'));
  actAs('reliability_engineer');
  operations = OPERATIONS;
  reply = (call) => {
    if (call.url.pathname.endsWith('/work-order-operations')) return jsonResponse(200, listPage(operations));
    if (call.url.pathname.endsWith('/assets')) return jsonResponse(200, listPage(ASSETS));
    return undefined;
  };
  calls = stubV2Fetch((call) => reply(call));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 26: header and card head (rulings 1–4; owner 15 Dec 2026)', () => {
  it('header: the eyebrow "Reliability" above the one h1, no breadcrumb, the tab title names both; no band', async () => {
    await loaded();
    const eyebrow = screen.getByText('Reliability');
    const heading = screen.getByRole('heading', { level: 1, name: 'Work-order operations' });
    expect(eyebrow.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(document.title.startsWith('Reliability · Work-order operations')).toBe(true);
    expect(screen.queryByRole('group', { name: 'Operations scope' })).toBeNull();
  });

  it('card head: the unlabelled asset field reads "Every asset"; a choice goes to the URL and the request', async () => {
    await loaded();
    const filters = within(screen.getByTestId('work-orders-operations')).getByTestId('section-filters');
    const field = within(filters).getByRole('combobox', { name: 'Asset' });
    expect(field).toHaveAttribute('placeholder', 'Every asset');
    expect(screen.queryByText('Asset', { selector: 'label' })).toBeNull();
    fireEvent.click(within(filters).getByRole('button', { name: 'Open the asset list' }));
    expect(within(filters).getAllByRole('option').map((option) => option.textContent)).toEqual(['Every asset', 'Main drive and gearbox · EXT1-Main', 'Gear pump · EXT2-GP']);
    fireEvent.click(within(filters).getByRole('option', { name: 'Main drive and gearbox · EXT1-Main' }));
    expect(screen.getByTestId('location')).toHaveTextContent('assetId=a1');
    await waitFor(() => expect(operationCalls().at(-1)?.url.searchParams.getAll('assetIds')).toEqual(['a1']));
    expect(within(filters).getByRole('combobox', { name: 'Asset' })).toHaveAttribute('placeholder', 'Main drive and gearbox · EXT1-Main');
  });

  it('stop scope: the "One stop" chip links to the stop\'s Repair tab with the exit glyph; its × shows every stop', async () => {
    await loaded('/master-data/work-orders?eventId=e1');
    const chip = screen.getByTestId('work-orders-stop');
    expect(within(screen.getByTestId('section-filters')).getByTestId('work-orders-stop')).toBe(chip);
    const link = within(chip).getByRole('link', { name: 'One stop' });
    expect(link).toHaveAttribute('href', '/events/e1?tab=repair');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(operationCalls()[0]?.url.searchParams.getAll('eventIds')).toEqual(['e1']);
    fireEvent.click(within(chip).getByRole('button', { name: 'Show every stop' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/master-data\/work-orders$/);
    expect(screen.queryByTestId('work-orders-stop')).toBeNull();
  });
});

describe('page 26: the one "?" and Import (owner 15 Dec 2026)', () => {
  it('one help, named by the card, with the rule and data basis only', async () => {
    await loaded();
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Operations']);
    fireEvent.click(helps[0]);
    const operationsHelp = await screen.findByRole('dialog', { name: 'About work-order operations' });
    expect(operationsHelp).toHaveTextContent('Maintenance operations from the CMMS, linked to the stops they repaired.');
    expect(operationsHelp).toHaveTextContent('Mean active repair time (MTTR)');
    expect(operationsHelp).toHaveTextContent('oldest first');
    expect(operationsHelp.textContent).not.toMatch(/upsert|server|MQTT|gateway/i);
  });

  it('writers get "Import" (grey) at the right end of the card head; it opens the import step page', async () => {
    await loaded();
    const end = within(screen.getByTestId('work-orders-operations')).getByTestId('section-head-end');
    const open = within(end).getByRole('link', { name: 'Import' });
    expect(open).toHaveAttribute('href', '/master-data/work-orders/import');
    expect(screen.queryByTestId('work-orders-import')).toBeNull();
  });
});

describe('page 26: rows (rulings 8–13, Ask 1; one value per cell, owner 14 Dec 2026)', () => {
  it('wide row: one value per cell, mono numbers, short plant dates, waiting and its reason apart, the absences', async () => {
    const found = await loaded();
    expect(within(found).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Work order', 'Operation', 'Description', 'Kind', 'Code', 'Asset', 'Actual start', 'Actual end', 'Waiting', 'Waiting reason', 'Stop']);
    const [first, second, running, other] = bodyRows(found);
    const cells = within(first).getAllByRole('cell');
    expect(within(cells[0]).getByText('WO-EXT1-20261017-01')).toHaveClass('font-mono');
    expect(cells[1]).toHaveTextContent(/^0010$/);
    expect(cells[2]).toHaveTextContent('Replace drive coupling');
    expect(cells[3]).toHaveTextContent('Repair');
    expect(cells[4]).toHaveTextContent(/^EXT1-Main$/);
    expect(cells[5]).toHaveTextContent(/^Main drive and gearbox$/);
    expect(cells[6]).toHaveTextContent(/^17 Oct 08:10$/);
    expect(cells[7]).toHaveTextContent(/^17 Oct 08:40$/);
    expect(found.textContent).not.toContain('2026-10-17');
    expect(cells[8]).toHaveTextContent(/^—$/);
    expect(cells[10]).toHaveTextContent(/^Linked$/);
    const waiting = within(second).getAllByRole('cell');
    expect(within(waiting[8]).getByTitle('2700 s')).toHaveTextContent('45 min');
    expect(waiting[9]).toHaveTextContent(/^Permit to work$/);
    expect(within(running).getAllByRole('cell')[7]).toHaveTextContent('Still running');
    expect(within(running).getAllByRole('cell')[2]).toHaveTextContent(/^—$/);
    expect(within(other).getAllByRole('cell')[10]).toHaveTextContent('Not linked');
    expect(other).toHaveTextContent('Other (not counted)');
  });

  it('owner 15 Dec 2026: the Source column shows only when the rows come from more than one source', async () => {
    operations = [...OPERATIONS.slice(0, 3), { ...OPERATIONS[3], source: 'Manual' }];
    const found = await loaded();
    const headers = within(found).getAllByRole('columnheader').map((th) => th.textContent);
    expect(headers[headers.length - 1]).toBe('Source');
    expect(within(bodyRows(found)[3]).getAllByRole('cell')[11]).toHaveTextContent(/^Manual$/);
  });

  it('a linked row opens its stop\'s Repair tab (the number is the keyboard path); an unlinked row leads nowhere', async () => {
    const found = await loaded();
    const [first, , , other] = bodyRows(found);
    expect(within(first).getByRole('link', { name: 'WO-EXT1-20261017-01' })).toHaveAttribute('href', '/events/e1?tab=repair');
    expect(within(other).queryByRole('link')).toBeNull();
    fireEvent.click(within(other).getAllByRole('cell')[3]);
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/master-data\/work-orders$/);
    fireEvent.click(within(first).getAllByRole('cell')[3]);
    expect(screen.getByTestId('location')).toHaveTextContent('/events/e1?tab=repair');
  });

  it('phone rows: one column of stacked lines, every fact kept, the running row and no empty waiting line', async () => {
    narrow();
    const found = await loaded();
    expect(within(found).getAllByRole('columnheader')).toHaveLength(1);
    const [first, second, running] = screen.getAllByTestId('work-order-stacked');
    const lines = Array.from(first.children).map((line) => line.textContent);
    expect(lines).toEqual(['WO-EXT1-20261017-01 / 0010 · Repair', 'Replace drive coupling', 'Main drive and gearbox · EXT1-Main', '17 Oct 08:10 – 08:40', 'Open the stop']);
    expect(within(first).getByText('WO-EXT1-20261017-01 / 0010')).toHaveClass('font-mono');
    expect(within(first).getByRole('link', { name: 'Open the stop' })).toHaveAttribute('href', '/events/e1?tab=repair');
    expect(second).toHaveTextContent('Waiting 45 min · Permit to work');
    expect(second).not.toHaveTextContent('CMMS');
    expect(running).toHaveTextContent('29 Oct 15:20 – Still running');
    expect(first.textContent).not.toContain('Waiting');
  });
});

describe('page 26: empty and error (ruling 14)', () => {
  it.each([
    ['reliability_engineer', '', 'Import the CMMS export to record active repair time.'],
    ['master_data_admin', '', 'No operations imported yet.'],
    ['reliability_engineer', '?assetId=a1', 'No operations on this asset.'],
    ['master_data_admin', '?eventId=e1', 'No operations linked to this stop.'],
  ])('as %s at "%s" the empty list says "%s"', async (role, search, text) => {
    actAs(role);
    operations = [];
    renderPage(`/master-data/work-orders${search}`);
    expect(await screen.findByText(text)).toBeInTheDocument();
    if (role === 'master_data_admin') expect(screen.queryByTestId('work-orders-import-open')).toBeNull();
  });

  it('a failed request shows the error and Retry, never an empty text', async () => {
    reply = (call) => (call.url.pathname.endsWith('/work-order-operations') ? jsonResponse(500, errorBody('INTERNAL', 'boom')) : undefined);
    renderPage();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText(/Import the CMMS export to record|No operations/)).toBeNull();
  });
});

describe('page 26: roles (rulings 20, 24)', () => {
  it.each(['production_accountant', 'quality_approver', 'production_engineer', 'operator'])('%s gets the refusal with the eyebrow', async (role) => {
    actAs(role);
    renderPage();
    expect(await screen.findByText('Your roles in this plant do not include Work-order operations.')).toBeInTheDocument();
    expect(screen.getByText('Reliability')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Work-order operations' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('manager_approver and TenantAdmin (a manager approver in its plant) list and import; a master-data administrator only lists', async () => {
    for (const role of ['manager_approver', 'TenantAdmin']) {
      actAs(role);
      const { unmount } = renderPage();
      await table();
      expect(screen.getByTestId('work-orders-import-open')).toBeInTheDocument();
      unmount();
    }
    actAs('master_data_admin');
    renderPage();
    await table();
    expect(screen.queryByTestId('work-orders-import-open')).toBeNull();
    expect(screen.getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
  });
});
