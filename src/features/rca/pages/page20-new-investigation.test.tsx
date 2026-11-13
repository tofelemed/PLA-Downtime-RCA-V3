import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse } from '@/test/v2-fetch';
import { NOW } from './page20-fixtures';
import { renderNewCase, stubNewCase, where } from './page20-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const SENTENCES = [
  'The investigation starts as Draft. Link events, approved loss lines or work orders from it afterwards.',
  'The new investigation is linked to the loss line, with its approved impact in the evidence package.',
  'Add the event to an existing investigation or open a new one. The link stores the evidence package; it never codes the event or changes its loss.',
];
const TODAY_KEYS = ['consequenceClass', 'description', 'priority', 'rootCause', 'status', 'targetCloseDate', 'teamCharter', 'teamLeadId', 'teamMemberIds', 'templateId', 'title', 'unitId'];

const card = () => screen.getByRole('region', { name: 'Investigation' });
const header = (name: string) => screen.getByRole('heading', { level: 1, name }).closest('header') as HTMLElement;
const legends = (root: HTMLElement) => [...root.querySelectorAll('fieldset > legend')].map((legend) => legend.textContent);
const part = (name: string) => within(card()).getByRole('group', { name });
const title = () => screen.getByLabelText(/^Title/);
const pending = () => new Promise<Response>(() => undefined);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('reliability_engineer');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('page 20: header (ruling 1)', () => {
  it('the eyebrow and the title only: no breadcrumb, description or back link', () => {
    stubNewCase();
    const { unmount } = renderNewCase(['/rca/new']);
    expect(within(header('New investigation')).getByText('Asset reliability')).toBeInTheDocument();
    expect(document.title).toContain('Asset reliability · New investigation');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('link', { name: /RCA analysis|Back to the stop/ })).toBeNull();
    for (const sentence of SENTENCES) expect(screen.queryByText(sentence)).toBeNull();
    unmount();
    renderNewCase(['/rca/new?eventId=e1']);
    expect(within(header('Investigate an event')).getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Back to the/ })).toBeNull();
  });
});

describe('page 20: the standalone form (rulings 5, 6, 13; Ask 1)', () => {
  it('one framed card with its help, and the parts Problem, Scope, Starting point (optional) in that order', async () => {
    stubNewCase();
    renderNewCase(['/rca/new']);
    expect(legends(card())).toEqual(['Problem', 'Scope', 'Starting point (optional)']);
    expect(within(card()).getByTestId('new-case-fields')).toBeInTheDocument();
    expect(title()).toBeRequired();
    expect(within(part('Problem')).getByLabelText('Problem statement')).toBeInTheDocument();
    const scope = part('Scope');
    expect(within(scope).getByRole('combobox', { name: 'Unit' })).toHaveTextContent('Whole plant');
    expect(within(scope).getByRole('combobox', { name: 'Priority' })).toHaveTextContent('Medium');
    expect(within(scope).getByLabelText(/^Target close date/)).toBeInTheDocument();
    expect(within(scope).getByRole('combobox', { name: 'Consequence class' })).toHaveTextContent('Not classified');
    fireEvent.click(within(card()).getByRole('button', { name: 'About this card: Investigation' }));
    const help = await screen.findByRole('dialog', { name: 'About new investigations' });
    expect(help).toHaveTextContent(SENTENCES[0]);
  });

  it('the consequence class travels in the create body (Ask 1); no other key is added', async () => {
    // the select's list scrolls its chosen option into view, which jsdom does not implement
    const scroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    onTestFinished(() => {
      if (scroll) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scroll);
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    });
    const calls = stubNewCase();
    renderNewCase(['/rca/new']);
    fireEvent.change(title(), { target: { value: 'Gear pump seal leak' } });
    fireEvent.click(within(part('Scope')).getByRole('combobox', { name: 'Consequence class' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Major' }));
    fireEvent.click(screen.getByTestId('create-case'));
    expect(await screen.findByTestId('case-opened')).toBeInTheDocument();
    const body = calls.find((call) => call.method === 'POST')?.body ?? {};
    expect(body.consequenceClass).toBe('major');
    expect(Object.keys(body).sort()).toEqual(TODAY_KEYS);
  });

  it('untouched, the consequence class is sent as null', async () => {
    const calls = stubNewCase();
    renderNewCase(['/rca/new']);
    fireEvent.change(title(), { target: { value: 'Gear pump seal leak' } });
    fireEvent.click(screen.getByTestId('create-case'));
    expect(await screen.findByTestId('case-opened')).toBeInTheDocument();
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ consequenceClass: null, status: 'Draft', priority: 'Medium', unitId: null });
  });

  it('without an active template, Template is disabled and says why (ruling 13)', async () => {
    stubNewCase();
    renderNewCase(['/rca/new']);
    const template = within(part('Starting point (optional)')).getByRole('combobox', { name: 'Template' });
    await waitFor(() => expect(template).toHaveAccessibleDescription('No active template in this plant.'));
    expect(template).toBeDisabled();
    expect(template).toHaveAttribute('title', 'No active template in this plant.');
  });
});

describe('page 20: busy words (ruling 7)', () => {
  it('"Creating…" while the investigation is being created', async () => {
    stubNewCase({ write: pending });
    renderNewCase(['/rca/new']);
    fireEvent.change(title(), { target: { value: 'Gear pump seal leak' } });
    fireEvent.click(screen.getByTestId('create-case'));
    await waitFor(() => expect(screen.getByTestId('create-case')).toHaveTextContent('Creating…'));
    expect(screen.getByTestId('create-case')).toBeDisabled();
  });

  it('"Linking…" while the event is being linked', async () => {
    stubNewCase({ write: pending });
    renderNewCase(['/rca/new?eventId=e1']);
    await waitFor(() => expect(title()).not.toHaveValue(''));
    fireEvent.click(screen.getByTestId('link-rca-submit'));
    await waitFor(() => expect(screen.getByTestId('link-rca-submit')).toHaveTextContent('Linking…'));
    expect(screen.getByTestId('link-rca-submit')).toBeDisabled();
  });
});

describe('page 20: Cancel returns to the opener (ruling 3)', () => {
  it('typed, Cancel asks first, then goes back to the page it was opened from', async () => {
    stubNewCase();
    renderNewCase(['/downtime/causes', '/rca/new?title=X']);
    fireEvent.change(title(), { target: { value: 'X and more' } });
    fireEvent.click(within(card()).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(where.current).toBe('/downtime/causes'));
  });

  it('opened directly: the list; with an event: the event page', async () => {
    stubNewCase();
    const { unmount } = renderNewCase(['/rca/new']);
    fireEvent.click(within(card()).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(where.current).toBe('/rca'));
    unmount();
    renderNewCase(['/rca/new?eventId=e1']);
    fireEvent.click(within(card()).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(where.current).toBe('/events/e1'));
  });
});

describe('page 20: no access (ruling 14)', () => {
  it('the header, the refusal and a band holding only the way out', () => {
    actAs('production_accountant');
    stubNewCase();
    const { unmount } = renderNewCase(['/rca/new']);
    expect(within(header('New investigation')).getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.getByText('Only reliability engineers and manager approvers open investigations.')).toBeInTheDocument();
    const exit = screen.getByRole('link', { name: 'RCA analysis' });
    expect(exit).toHaveAttribute('href', '/rca');
    expect(exit.querySelector('[data-exit-glyph]')).not.toBeNull();
    unmount();
    renderNewCase(['/rca/new?eventId=e1']);
    expect(screen.getByRole('heading', { level: 1, name: 'New investigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the event' })).toHaveAttribute('href', '/events/e1');
  });
});

describe('page 20: kept', () => {
  it('a refused loss-line link keeps the page with "Open the investigation"', async () => {
    stubNewCase({ write: (call) => (call.url.pathname.endsWith('/links') ? jsonResponse(422, errorBody('INVALID_REFERENCE', 'targetId')) : undefined) });
    renderNewCase(['/rca/new?lossLineId=l1&title=Availability+loss']);
    expect(screen.getByTestId('create-case')).toHaveTextContent('Create investigation and link the loss line');
    fireEvent.click(screen.getByTestId('create-case'));
    expect(await screen.findByTestId('loss-line-link-failed')).toHaveTextContent('could not be linked');
    expect(screen.getByRole('link', { name: 'Open the investigation' })).toHaveAttribute('href', '/rca/c-new');
    fireEvent.click(within(card()).getByRole('button', { name: 'About this card: Investigation' }));
    expect(await screen.findByRole('dialog', { name: 'About new investigations' })).toHaveTextContent(SENTENCES[1]);
  });
});
