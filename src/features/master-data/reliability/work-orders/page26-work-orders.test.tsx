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
const importPanel = () => screen.getByTestId('work-orders-import');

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

describe('page 26: header and band (rulings 1–4)', () => {
  it('header: the eyebrow "Asset reliability" above the one h1, no breadcrumb, the tab title names both', async () => {
    await loaded();
    const eyebrow = screen.getByText('Asset reliability');
    const heading = screen.getByRole('heading', { level: 1, name: 'Work-order operations' });
    expect(eyebrow.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(document.title.startsWith('Asset reliability · Work-order operations')).toBe(true);
  });

  it('band before the cards: the unlabelled asset field reads "Every asset"; a choice goes to the URL and the request', async () => {
    await loaded();
    const band = screen.getByRole('group', { name: 'Operations scope' });
    expect(band.compareDocumentPosition(screen.getByRole('heading', { level: 2, name: 'Operations' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const field = within(band).getByRole('combobox', { name: 'Asset' });
    expect(field).toHaveAttribute('placeholder', 'Every asset');
    expect(screen.queryByText('Asset', { selector: 'label' })).toBeNull();
    fireEvent.click(within(band).getByRole('button', { name: 'Open the asset list' }));
    expect(within(band).getAllByRole('option').map((option) => option.textContent)).toEqual(['Every asset', 'EXT1-Main — Main drive and gearbox', 'EXT2-GP — Gear pump']);
    fireEvent.click(within(band).getByRole('option', { name: 'EXT1-Main — Main drive and gearbox' }));
    expect(screen.getByTestId('location')).toHaveTextContent('assetId=a1');
    await waitFor(() => expect(operationCalls().at(-1)?.url.searchParams.getAll('assetIds')).toEqual(['a1']));
    expect(within(band).getByRole('combobox', { name: 'Asset' })).toHaveAttribute('placeholder', 'EXT1-Main — Main drive and gearbox');
  });

  it('stop scope: "Operations of one stop" links to the stop\'s Repair tab with the exit glyph; "Show every stop" leaves it', async () => {
    await loaded('/master-data/work-orders?eventId=e1');
    const band = screen.getByRole('group', { name: 'Operations scope' });
    const scope = within(band).getByRole('status');
    expect(scope).toHaveTextContent('Operations of one stop');
    const link = within(scope).getByRole('link', { name: 'one stop' });
    expect(link).toHaveAttribute('href', '/events/e1?tab=repair');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(operationCalls()[0]?.url.searchParams.getAll('eventIds')).toEqual(['e1']);
    fireEvent.click(within(band).getByRole('button', { name: 'Show every stop' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/master-data\/work-orders$/);
    expect(within(band).queryByRole('status')).toBeNull();
  });
});

describe('page 26: cards and help (rulings 5–7)', () => {
  it('one help button per card, named by the card; the dialogs carry the definitions in plain words', async () => {
    await loaded();
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Operations', 'About this card: Import the CMMS export']);
    expect(screen.queryByRole('button', { name: 'About work-order operations' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'About the CMMS import' })).toBeNull();
    fireEvent.click(helps[0]);
    const operationsHelp = await screen.findByRole('dialog', { name: 'About work-order operations' });
    expect(operationsHelp).toHaveTextContent('Maintenance operations from the CMMS, linked to the stops they repaired.');
    expect(operationsHelp).toHaveTextContent('Mean active repair time (MTTR)');
    expect(operationsHelp).toHaveTextContent('oldest first');
    expect(operationsHelp.textContent).not.toMatch(/upsert|server/i);
    fireEvent.keyDown(operationsHelp, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Import the CMMS export' }));
    const importHelp = await screen.findByRole('dialog', { name: 'About the CMMS import' });
    expect(importHelp).toHaveTextContent('replaces the stored operation with the same work-order and operation numbers, or adds it');
    expect(importHelp.textContent).not.toMatch(/upsert|server/i);
  });
});

describe('page 26: rows (rulings 8–13, Ask 1)', () => {
  it('wide row: eight headings, mono numbers with the CMMS text under them, short plant dates, waiting, Open and the absences', async () => {
    const found = await loaded();
    expect(within(found).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Work order', 'Kind', 'Asset', 'Actual start', 'Actual end', 'Waiting', 'Stop', 'Source']);
    const [first, second, running, other] = bodyRows(found);
    const numbers = within(first).getByText('WO-EXT1-20261017-01 / 0010');
    expect(numbers).toHaveClass('font-mono');
    expect(numbers.nextElementSibling).toHaveTextContent('Replace drive coupling');
    expect(first).toHaveTextContent('Repair');
    expect(first).toHaveTextContent('EXT1-Main — Main drive and gearbox');
    expect(within(first).getAllByRole('cell')[3]).toHaveTextContent(/^17 Oct 08:10$/);
    expect(within(first).getAllByRole('cell')[4]).toHaveTextContent(/^17 Oct 08:40$/);
    expect(found.textContent).not.toContain('2026-10-17');
    expect(within(first).getAllByRole('cell')[5]).toHaveTextContent(/^—$/);
    const waiting = within(second).getAllByRole('cell')[5];
    expect(waiting).toHaveTextContent('45 min · Permit to work');
    expect(within(waiting).getByTitle('2700 s')).toHaveTextContent('45 min');
    const open = within(first).getByRole('link', { name: 'Open the stop' });
    expect(open).toHaveTextContent(/^Open$/);
    expect(open).toHaveAttribute('href', '/events/e1?tab=repair');
    expect(open.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(running).getAllByRole('cell')[4]).toHaveTextContent('Still running');
    expect(other).toHaveTextContent('Not linked');
    expect(other).toHaveTextContent('Other (not counted)');
  });

  it('description line: a row without CMMS text shows the numbers alone', async () => {
    const found = await loaded();
    const numbers = within(bodyRows(found)[2]).getByText('WO-EXT2-20261029-03 / 0020');
    expect(numbers.nextElementSibling).toBeNull();
    expect(within(bodyRows(found)[2]).getAllByRole('cell')[0]).toHaveTextContent(/^WO-EXT2-20261029-03 \/ 0020$/);
  });

  it('phone rows: one column of stacked lines, every fact kept, the running row and no empty waiting line', async () => {
    narrow();
    const found = await loaded();
    expect(within(found).getAllByRole('columnheader')).toHaveLength(1);
    const [first, second, running] = screen.getAllByTestId('work-order-stacked');
    const lines = Array.from(first.children).map((line) => line.textContent);
    expect(lines).toEqual(['WO-EXT1-20261017-01 / 0010 · Repair', 'Replace drive coupling', 'EXT1-Main — Main drive and gearbox', '17 Oct 08:10 – 08:40', 'CMMS', 'Open the stop']);
    expect(within(first).getByText('WO-EXT1-20261017-01 / 0010')).toHaveClass('font-mono');
    expect(within(first).getByRole('link', { name: 'Open the stop' })).toHaveAttribute('href', '/events/e1?tab=repair');
    expect(second).toHaveTextContent('Waiting 45 min · Permit to work · CMMS');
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
    if (role === 'master_data_admin') expect(screen.queryByTestId('work-orders-import')).toBeNull();
  });

  it('a failed request shows the error and Retry, never an empty text', async () => {
    reply = (call) => (call.url.pathname.endsWith('/work-order-operations') ? jsonResponse(500, errorBody('INTERNAL', 'boom')) : undefined);
    renderPage();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText(/Import the CMMS export to record|No operations/)).toBeNull();
  });
});

describe('page 26: the import (rulings 17, 18)', () => {
  const ROWS = 'workOrderId,operationId,kind,startedAt,assetCode\nWO-1,0010,repair,2026-10-29T10:35:00Z,EXT2-GP';

  it('Check and Import say why they are disabled while the box is empty', async () => {
    await loaded();
    const panel = importPanel();
    for (const name of ['Check', 'Import']) {
      const button = within(panel).getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription('Paste the rows first.');
    }
    fireEvent.change(within(panel).getByRole('textbox'), { target: { value: ROWS } });
    expect(within(panel).getByRole('button', { name: 'Check' })).toBeEnabled();
    expect(within(panel).getByRole('button', { name: 'Import' })).toBeEnabled();
    expect(within(panel).queryByText('Paste the rows first.')).toBeNull();
  });

  it('a refusal reads "The import was refused; nothing was stored" with the row problems; the rows stay', async () => {
    const refusal = errorBody('WORK_ORDER_IMPORT_INVALID', 'Some rows are not valid', { errors: [{ line: 2, message: 'no active asset with the code PEL-01 in your units' }] });
    reply = (call) => {
      if (call.url.pathname.endsWith('/work-order-operations/import')) return jsonResponse(422, refusal);
      if (call.url.pathname.endsWith('/work-order-operations')) return jsonResponse(200, listPage(OPERATIONS));
      return undefined;
    };
    await loaded();
    const panel = importPanel();
    fireEvent.change(within(panel).getByRole('textbox'), { target: { value: ROWS } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Import' }));
    const alert = await within(panel).findByRole('alert');
    expect(alert).toHaveTextContent('The import was refused; nothing was stored');
    expect(within(panel).getByText('Row 2: no active asset with the code PEL-01 in your units')).toBeInTheDocument();
    expect(within(panel).getByRole('textbox')).toHaveValue(ROWS);
    expect(screen.queryByText(/server/i)).toBeNull();
  });
});

describe('page 26: roles (rulings 20, 24)', () => {
  it.each(['production_accountant', 'quality_approver', 'production_engineer', 'operator'])('%s gets the refusal with the eyebrow', async (role) => {
    actAs(role);
    renderPage();
    expect(await screen.findByText('Your roles in this plant do not include Work-order operations.')).toBeInTheDocument();
    expect(screen.getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Work-order operations' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('manager_approver and TenantAdmin (a manager approver in its plant) list and import; a master-data administrator only lists', async () => {
    for (const role of ['manager_approver', 'TenantAdmin']) {
      actAs(role);
      const { unmount } = renderPage();
      await table();
      expect(importPanel()).toBeInTheDocument();
      unmount();
    }
    actAs('master_data_admin');
    renderPage();
    await table();
    expect(screen.queryByTestId('work-orders-import')).toBeNull();
    expect(screen.getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
  });
});
