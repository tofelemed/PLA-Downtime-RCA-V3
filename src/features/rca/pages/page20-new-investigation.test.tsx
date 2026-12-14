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
];
const TODAY_KEYS = ['consequenceClass', 'description', 'priority', 'rootCause', 'status', 'targetCloseDate', 'teamCharter', 'teamLeadId', 'teamMemberIds', 'templateId', 'title', 'unitId'];

const form = () => screen.getByTestId('start-steps');
const header = () => screen.getByRole('heading', { level: 1, name: 'Start investigation' }).closest('header') as HTMLElement;
const stepNames = () => [...within(form()).getByRole('list', { name: 'Steps' }).querySelectorAll('button')].map((button) => button.textContent?.replace(/^\d+/, ''));
const title = () => screen.getByLabelText(/^Title/);
const next = () => fireEvent.click(screen.getByTestId('start-steps-next'));
const pending = () => new Promise<Response>(() => undefined);
/** Title typed, then Next to Scope and Next to Review. */
const toReview = (text = 'Gear pump seal leak') => {
  fireEvent.change(title(), { target: { value: text } });
  next();
  next();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('reliability_engineer');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('P03 D10: header and steps of a standalone start', () => {
  it('"RCA analysis › Start investigation"; the steps Problem · Scope · Review; no explanatory text', () => {
    stubNewCase();
    renderNewCase(['/rca/new']);
    expect(within(header()).getByRole('link', { name: 'RCA analysis' })).toHaveAttribute('href', '/rca');
    expect(stepNames()).toEqual(['Problem', 'Scope', 'Review']);
    for (const sentence of SENTENCES) expect(screen.queryByText(sentence)).toBeNull();
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('Next waits for the title and says why', () => {
    stubNewCase();
    renderNewCase(['/rca/new']);
    expect(title()).toBeRequired();
    expect(screen.getByTestId('start-steps-next')).toBeDisabled();
    expect(screen.getByTestId('start-steps-next')).toHaveAccessibleDescription(/title/i);
    fireEvent.change(title(), { target: { value: 'Gear pump seal leak' } });
    expect(screen.getByTestId('start-steps-next')).toBeEnabled();
  });

  it('Scope: Unit Whole plant, Consequence class Not classified, Priority Not set (D11), Target close date', () => {
    stubNewCase();
    renderNewCase(['/rca/new']);
    fireEvent.change(title(), { target: { value: 'Gear pump seal leak' } });
    next();
    const scope = screen.getByTestId('start-scope');
    expect(within(scope).getByRole('combobox', { name: 'Unit' })).toHaveTextContent('Whole plant');
    expect(within(scope).getByRole('combobox', { name: 'Priority' })).toHaveTextContent('Not set');
    expect(within(scope).getByRole('combobox', { name: 'Consequence class' })).toHaveTextContent('Not classified');
    expect(within(scope).getByTestId('case-target')).toBeInTheDocument();
  });

  it('without an active template, Template is disabled and says why on hover', async () => {
    stubNewCase();
    renderNewCase(['/rca/new']);
    fireEvent.change(title(), { target: { value: 'Gear pump seal leak' } });
    next();
    const template = within(screen.getByTestId('start-scope')).getByRole('combobox', { name: 'Template' });
    await waitFor(() => expect(template).toHaveAccessibleDescription('No active template in this plant.'));
    expect(template).toBeDisabled();
    expect(template).toHaveAttribute('title', 'No active template in this plant.');
  });

  it('Review lists what will be saved, the priority "Not set"', () => {
    stubNewCase();
    renderNewCase(['/rca/new']);
    toReview();
    const review = screen.getByTestId('start-review');
    expect(review).toHaveTextContent('Gear pump seal leak');
    expect(review).toHaveTextContent('PriorityNot set');
    expect(review).toHaveTextContent('Consequence classNot classified');
    expect(screen.getByTestId('start-steps-submit')).toHaveTextContent('Create investigation');
  });
});

describe('P03 D10, D11: the save', () => {
  it('the same create body as before, the priority unset as null; "Investigation opened" with Open investigation and the way back', async () => {
    const calls = stubNewCase();
    renderNewCase(['/rca/new']);
    toReview();
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    const done = await screen.findByTestId('step-result-success');
    expect(done).toHaveTextContent('Investigation opened');
    expect(within(done).getByRole('link', { name: 'Open investigation' })).toHaveAttribute('href', '/rca/c-new');
    expect(within(done).getByRole('link', { name: 'Back to RCA analysis' })).toHaveAttribute('href', '/rca');
    const body = calls.find((call) => call.method === 'POST')?.body ?? {};
    expect(Object.keys(body).sort()).toEqual(TODAY_KEYS);
    expect(body).toMatchObject({ consequenceClass: null, status: 'Draft', priority: null, unitId: null, title: 'Gear pump seal leak' });
  });

  it('a chosen consequence class and priority travel in the body', async () => {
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
    next();
    fireEvent.click(screen.getByRole('combobox', { name: 'Consequence class' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Major' }));
    fireEvent.click(screen.getByRole('combobox', { name: 'Priority' }));
    fireEvent.click(await screen.findByRole('option', { name: 'High' }));
    next();
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    await screen.findByTestId('step-result-success');
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ consequenceClass: 'major', priority: 'High' });
  });

  it('"Saving…" while the investigation is being created', async () => {
    stubNewCase({ write: pending });
    renderNewCase(['/rca/new']);
    toReview();
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    await waitFor(() => expect(screen.getByTestId('start-steps-submit')).toHaveTextContent('Saving…'));
    expect(screen.getByTestId('start-steps-submit')).toBeDisabled();
  });

  it('a refusal shows the server reason; Back returns to the step of the refused field', async () => {
    stubNewCase({ write: () => jsonResponse(422, { ...errorBody('VALIDATION_FAILED', 'Invalid'), fieldErrors: [{ field: 'title', message: 'title is too long' }] }) });
    renderNewCase(['/rca/new']);
    toReview();
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    const refused = await screen.findByTestId('step-result-error');
    expect(within(refused).getByTestId('start-refusal')).toBeInTheDocument();
    fireEvent.click(within(refused).getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('start-steps-step-problem')).toBeInTheDocument();
    expect(title()).toHaveValue('Gear pump seal leak');
  });

  it('a refused loss-line link keeps the investigation and says so, with Open investigation', async () => {
    stubNewCase({ write: (call) => (call.url.pathname.endsWith('/links') ? jsonResponse(422, errorBody('INVALID_REFERENCE', 'targetId')) : undefined) });
    renderNewCase(['/rca/new?lossLineId=l1&title=Availability+loss']);
    next();
    next();
    expect(screen.getByTestId('start-review')).toHaveTextContent('Loss line');
    expect(screen.getByTestId('start-steps-submit')).toHaveTextContent('Create investigation and link the loss line');
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    const outcome = await screen.findByTestId('step-result-error');
    expect(outcome).toHaveTextContent('Investigation saved; the loss line was not linked');
    expect(within(outcome).getByTestId('loss-line-link-failed')).toBeInTheDocument();
    expect(within(outcome).getByRole('link', { name: 'Open investigation' })).toHaveAttribute('href', '/rca/c-new');
  });
});

describe('page 20 ruling 3: Cancel returns to the opener', () => {
  it('typed, Cancel asks first, then goes back to the page it was opened from', async () => {
    stubNewCase();
    renderNewCase(['/downtime/causes', '/rca/new?title=X']);
    fireEvent.change(title(), { target: { value: 'X and more' } });
    fireEvent.click(within(form()).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(where.current).toBe('/downtime/causes'));
  });

  it('opened directly and untouched: the list without asking', async () => {
    stubNewCase();
    renderNewCase(['/rca/new']);
    fireEvent.click(within(form()).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(where.current).toBe('/rca'));
  });
});

describe('page 20 ruling 14: no access', () => {
  it('the title, the refusal and the parent as the way out', () => {
    actAs('production_accountant');
    stubNewCase();
    const { unmount } = renderNewCase(['/rca/new']);
    expect(screen.getByText('Only reliability engineers and manager approvers open investigations.')).toBeInTheDocument();
    expect(within(header()).getByRole('link', { name: 'RCA analysis' })).toHaveAttribute('href', '/rca');
    expect(screen.queryByTestId('start-steps')).toBeNull();
    unmount();
    renderNewCase(['/rca/new?eventId=e1']);
    expect(within(header()).getByRole('link', { name: 'Event' })).toHaveAttribute('href', '/events/e1');
  });
});
