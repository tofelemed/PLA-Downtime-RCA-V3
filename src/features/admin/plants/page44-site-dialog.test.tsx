import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { actAs } from '@/test/acting-user';
import { hdpeClockView } from '@/test/plant-clock-view';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const selection = { tenant: { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o1' } };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { SitesSection } = await import('./sites-section');

const SITE = { id: 's-main', name: 'HDPE plant', timezone: 'Asia/Tehran', operationalDayStart: '06:00:00', isDefault: true, unitCount: 2 };

describe('page 44 site dialog', () => {
  let calls: V2Call[];
  let hold: Promise<void> | null;

  const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><SitesSection /></QueryClientProvider>);
  const open = async (name: string) => {
    fireEvent.click(await screen.findByRole('button', { name }));
    return screen.findByRole('dialog');
  };
  const openRow = async (name: RegExp) => {
    fireEvent.click(await screen.findByRole('row', { name }));
    return screen.findByRole('dialog');
  };

  beforeEach(() => {
    actAs('SuperAdmin');
    hold = null;
    calls = stubV2Fetch((call) => {
      if (call.method === 'POST') return undefined;
      if (call.method === 'PATCH') return jsonResponse(200, { ...SITE, name: 'Main yard' });
      if (call.url.pathname === '/api/v2/sites') return jsonResponse(200, listPage([SITE]));
      // the plant time zone shown in the dialog is the plant clock's (Task 1.8a)
      if (call.url.pathname === '/api/v2/plant-clock') return jsonResponse(200, hdpeClockView());
      return undefined;
    });
    const stubbed = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
      if ((init.method ?? 'GET') === 'POST' && hold) await hold;
      const response = await stubbed(url, init);
      return (init.method ?? 'GET') === 'POST' ? jsonResponse(201, { ...SITE, id: 's-new', name: 'North yard', isDefault: false }) : response;
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('add: no description line, no ⓘ, 40 px fields, the plant zone read-only, no day start; exactly the fields given', async () => {
    show();
    const dialog = await open('Add site');
    expect(within(dialog).getByRole('heading', { name: 'Add site to HDPE plant' })).toBeInTheDocument();
    expect(within(dialog).queryByText(/Sites use the plant’s time zone/)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /^About / })).toBeNull();
    for (const input of within(dialog).getAllByRole('textbox')) expect(input).not.toHaveClass('h-9');
    expect(within(dialog).getByRole('form', { name: 'Add site' })).not.toHaveClass('[&_input]:h-9');
    // Task 1.4 (T13): the plant owns the time zone, so the dialog shows it and has no zone input
    expect(within(dialog).queryByRole('textbox', { name: /^Time zone/ })).toBeNull();
    expect(await within(dialog).findByText('Asia/Tehran')).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: 'Time zone' })).toHaveTextContent('Asia/Tehran');
    expect(document.querySelector('datalist')).toBeNull();
    // Task 1.5 (T05): the calendar version in force owns the day start, so a site has no Day start input
    expect(within(dialog).queryByLabelText(/^Day start/)).toBeNull();
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'North yard' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add site' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ name: 'North yard' }]);
  });

  it('add: a blank name is marked on its field and nothing is sent', async () => {
    show();
    const dialog = await open('Add site');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add site' }));
    expect(await within(dialog).findByText('Enter a name.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Name/)).toHaveAttribute('aria-invalid', 'true');
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('rename: the whole row opens it, no description line, the name only, posts { name }', async () => {
    show();
    const dialog = await openRow(/Rename site HDPE plant/);
    expect(within(dialog).getByRole('heading', { name: 'Rename HDPE plant' })).toBeInTheDocument();
    expect(within(dialog).queryByText(/only the name changes/)).toBeNull();
    expect(within(dialog).queryByLabelText(/^Time zone/)).toBeNull();
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Main yard' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Rename site' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls.filter((call) => call.method === 'PATCH').map((call) => call.body)).toEqual([{ name: 'Main yard' }]);
  });

  it('busy: the primary reads "Adding…" while the request runs', async () => {
    let release = () => undefined as void;
    hold = new Promise<void>((resolve) => { release = resolve; });
    show();
    const dialog = await open('Add site');
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'North yard' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add site' }));
    expect(await within(dialog).findByRole('button', { name: 'Adding…' })).toBeDisabled();
    release();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
