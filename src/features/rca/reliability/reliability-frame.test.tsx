import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { ReliabilityFrame } = await import('./reliability-frame');
const { ReliabilityBand } = await import('./reliability-band');
const { UnitSearchField } = await import('./unit-search-field');
const { RankToggle } = await import('./rank-toggle');
const { RELIABILITY_PAGES } = await import('./reliability-pages');

const TITLES: Record<string, string> = { '/reliability/bad-actors': 'Bad actors', '/reliability/causes': 'Recurring causes', '/reliability/portfolio': 'Cause portfolio' };

const inRouter = (path: string, node: ReactNode) => render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>);

const frameAt = (path: string) =>
  inRouter(
    `${path}?month=2027-03&unitId=u1`,
    <ReliabilityFrame title={TITLES[path]}>
      <p>content</p>
    </ReliabilityFrame>,
  );

const phoneWidth = (narrow: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: narrow ? !query.includes('min-width') : true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

describe('the 21–23 frame: header and tab row (rulings S1, S2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(Object.entries(TITLES))('header on %s: eyebrow "Asset reliability" above the title, nothing else', (path, title) => {
    const { container } = frameAt(path);
    const header = container.querySelector('header') as HTMLElement;
    expect(within(header).getByText('Asset reliability')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(header.textContent).toBe(`Asset reliability${title}`);
  });

  it('tab row: three real links in work order, the current one marked, no query string carried', () => {
    frameAt('/reliability/causes');
    const nav = screen.getByRole('navigation', { name: 'Reliability analysis pages' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Bad actors', 'Recurring causes', 'Cause portfolio']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/reliability/bad-actors', '/reliability/causes', '/reliability/portfolio']);
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([null, 'page', null]);
    expect(RELIABILITY_PAGES.map((page) => page.key)).toEqual(['bad-actors', 'causes', 'portfolio']);
  });

  it('no foot strip and no "Next" link on any tab (owner 9 Dec 2026)', () => {
    for (const path of Object.keys(TITLES)) {
      const frame = frameAt(path);
      expect(screen.queryByTestId('reliability-foot-strip')).toBeNull();
      expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
      frame.unmount();
    }
  });

  it('band folds below 640 px into one summary button; from 640 px its fields show', () => {
    phoneWidth(true);
    const phone = inRouter('/reliability/bad-actors', <ReliabilityBand summary="November 2026 · By asset · Top 5"><label htmlFor="f">Field</label><input id="f" /></ReliabilityBand>);
    const band = screen.getByTestId('reliability-band');
    expect(band).toHaveAttribute('aria-label', 'Reliability scope');
    expect(within(band).getAllByRole('button')).toHaveLength(1);
    expect(within(band).getByRole('button', { name: /November 2026 · By asset · Top 5/ })).toBeInTheDocument();
    expect(within(band).queryByLabelText('Field')).toBeNull();
    phone.unmount();
    phoneWidth(false);
    inRouter('/reliability/bad-actors', <ReliabilityBand summary="November 2026 · By asset · Top 5"><label htmlFor="f">Field</label><input id="f" /></ReliabilityBand>);
    expect(within(screen.getByTestId('reliability-band')).getByLabelText('Field')).toBeInTheDocument();
    expect(screen.queryByTestId('band-summary')).toBeNull();
  });
});

describe('UnitSearchField (ruling S4)', () => {
  beforeEach(() => {
    actAs('SuperAdmin', 'u-1');
    stubV2Fetch(() => jsonResponse(200, listPage([{ id: 'u1', code: 'EXT1', name: 'Extruder1' }, { id: 'u2', code: 'PEL', name: 'Pelletizer' }])));
  });
  afterEach(() => vi.unstubAllGlobals());

  const renderField = (value: string, onChange = vi.fn()) => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <UnitSearchField value={value} onChange={onChange} />
      </QueryClientProvider>,
    );
    return onChange;
  };

  it('a search field named "Units", "All units" for every unit; a choice calls back with the unit id, "All units" with ""', async () => {
    const onChange = renderField('');
    const field = screen.getByRole('combobox', { name: 'Units' });
    expect(field).toHaveAttribute('placeholder', 'All units');
    fireEvent.click(screen.getByRole('button', { name: 'Open the units list' }));
    const options = await screen.findAllByRole('option');
    await waitFor(() => expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['All units', 'EXT1 — Extruder1', 'PEL — Pelletizer']));
    expect(options[0]).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'EXT1 — Extruder1' }));
    expect(onChange).toHaveBeenCalledWith('u1');
  });

  it('choosing "All units" from a unit calls back with ""', async () => {
    const onChange = renderField('u2');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Units' })).toHaveAttribute('placeholder', 'PEL — Pelletizer'));
    fireEvent.click(screen.getByRole('button', { name: 'Open the units list' }));
    fireEvent.click(await screen.findByRole('option', { name: 'All units' }));
    expect(onChange).toHaveBeenCalledWith('');
  });
});

describe('RankToggle (ruling S5)', () => {
  it('a radio group named "Rank by": the chosen option checked, another calls back with its value', () => {
    const onChange = vi.fn();
    render(<RankToggle value="quantity" options={[{ value: 'quantity', label: 'Approved lost quantity' }, { value: 'stops', label: 'Incidents' }]} onChange={onChange} />);
    const group = screen.getByRole('group', { name: 'Rank by' });
    expect(within(group).getByRole('radio', { name: 'Approved lost quantity' })).toHaveAttribute('aria-checked', 'true');
    expect(within(group).getByRole('radio', { name: 'Incidents' })).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(within(group).getByRole('radio', { name: 'Incidents' }));
    expect(onChange).toHaveBeenCalledWith('stops');
  });
});
