import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { actAs } from '@/test/acting-user';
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

  beforeEach(() => {
    actAs('SuperAdmin');
    hold = null;
    calls = stubV2Fetch((call) => {
      if (call.method === 'POST') return undefined;
      if (call.method === 'PATCH') return jsonResponse(200, { ...SITE, name: 'Main yard' });
      if (call.url.pathname === '/api/v2/sites') return jsonResponse(200, listPage([SITE]));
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

  it('add: one description line, no ⓘ, 40 px fields, the zone list, the day start hint; exactly the fields given', async () => {
    show();
    const dialog = await open('Add site');
    expect(within(dialog).getByRole('heading', { name: 'Add site to HDPE plant' })).toBeInTheDocument();
    expect(within(dialog).getByText('Leave time zone and day start empty to use the plant’s.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /^About / })).toBeNull();
    for (const input of within(dialog).getAllByRole('textbox')) expect(input).not.toHaveClass('h-9');
    expect(within(dialog).getByRole('form', { name: 'Add site' })).not.toHaveClass('[&_input]:h-9');
    const zone = within(dialog).getByLabelText(/^Time zone/);
    const list = document.getElementById(zone.getAttribute('list') ?? '');
    expect(list?.tagName).toBe('DATALIST');
    expect(list?.querySelector('option[value="Asia/Tehran"]')).not.toBeNull();
    expect(within(dialog).getByText('When the production day starts (HH:MM), e.g. 06:00.')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'North yard' } });
    fireEvent.change(within(dialog).getByLabelText(/^Day start/), { target: { value: '06:00' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add site' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ name: 'North yard', operationalDayStart: '06:00' }]);
  });

  it('add: a day start that is not HH:MM is marked on its field', async () => {
    show();
    const dialog = await open('Add site');
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'North yard' } });
    fireEvent.change(within(dialog).getByLabelText(/^Day start/), { target: { value: '6:5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add site' }));
    expect(await within(dialog).findByText('Use HH:MM, e.g. 06:00.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Day start/)).toHaveAttribute('aria-invalid', 'true');
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('rename: its own description line, the name only, posts { name }', async () => {
    show();
    const dialog = await open('Rename site HDPE plant');
    expect(within(dialog).getByRole('heading', { name: 'Rename HDPE plant' })).toBeInTheDocument();
    expect(within(dialog).getByText('Units on this site keep it; only the name changes.')).toBeInTheDocument();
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
