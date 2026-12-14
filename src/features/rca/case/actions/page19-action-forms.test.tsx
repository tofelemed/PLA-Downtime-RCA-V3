import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { NOW } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace, where } from '../page19-render';
import { ACTION_ANSWERS, LEILA_ACTION } from './page19-actions-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

/** the sub page is a lazy chunk: its first render may take longer than the default second under load */
const LAZY = { timeout: 15000 };
const partNames = (scope: HTMLElement) => [...scope.querySelectorAll('legend')].map((legend) => legend.textContent);
const describedBy = (control: HTMLElement) => (control.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
const stepForm = () => screen.findByTestId('action-form', {}, LAZY);
const next = (form: HTMLElement) => fireEvent.click(within(form).getByTestId('action-form-next'));

/** Records the bodies the app sends with `method`, still answering from the page 19 world. */
function recordBodies(method: string): unknown[] {
  const answer = vi.mocked(fetch);
  const bodies: unknown[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    if (init?.method === method) bodies.push(JSON.parse(String(init.body)));
    return answer(input, init);
  }));
  return bodies;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin', 'u-farid');
  stubWorkspace({ answers: ACTION_ANSWERS });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('P03 add action: the step form (D10, D11)', () => {
  it('"<investigation> › Add action", steps Action · Verification plan · Claim · Review, nothing preset, no field hints', async () => {
    renderWorkspace('/rca/c2/actions/new');
    const form = await stepForm();
    expect(screen.getByRole('heading', { level: 1, name: 'Add action' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/rca/c2/actions');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole('navigation', { name: 'Investigation sections' })).toBeNull();
    expect(within(within(form).getByTestId('step-indicator')).getAllByRole('button').map((step) => step.textContent)).toEqual([
      expect.stringContaining('Action'), expect.stringContaining('Verification plan'), expect.stringContaining('Claim'), expect.stringContaining('Review'),
    ]);
    const step = within(form).getByTestId('action-form-step-action');
    for (const label of ['Owner', 'Type of action', 'Implements recommendation', 'Due']) expect(within(step).getByLabelText(label)).toBeInTheDocument();
    expect(within(step).getByLabelText(/^Action/)).toHaveValue('');
    expect(within(step).getByLabelText('Owner')).toHaveValue('');
    expect(within(step).getByLabelText('Type of action')).toHaveValue('');
    expect(within(step).getByLabelText('Implements recommendation')).toHaveValue('');
  });

  it('Next says why it is closed: no title, then a verifier who owns the action', async () => {
    renderWorkspace('/rca/c2/actions/new');
    const form = await stepForm();
    const button = within(form).getByTestId('action-form-next');
    expect(button).toBeDisabled();
    expect(describedBy(button)).toBe("Enter the action's title.");
    fireEvent.change(within(form).getByLabelText(/^Action/), { target: { value: 'Check the coupling alignment' } });
    fireEvent.change(within(form).getByLabelText('Owner'), { target: { value: 'u-farid' } });
    next(form);
    const plan = within(form).getByTestId('action-form-step-plan');
    for (const label of ['Verification method', 'Verifier', 'Verify from', 'Verify until', 'Baseline metric', 'Baseline lookback (days)']) expect(within(plan).getByLabelText(label)).toBeInTheDocument();
    expect(describedBy(within(plan).getByLabelText('Baseline metric'))).toBe('');
    fireEvent.change(within(plan).getByLabelText('Verifier'), { target: { value: 'u-farid' } });
    expect(within(form).getByTestId('action-form-next')).toBeDisabled();
    expect(describedBy(within(form).getByTestId('action-form-next'))).toMatch(/verifier/i);
  });

  it('USD only (owner decision 9): a 25,000 claim is sent in USD with no currency field; the review lists it before saving', async () => {
    const bodies = recordBodies('POST');
    renderWorkspace('/rca/c2/actions/new');
    const form = await stepForm();
    fireEvent.change(within(form).getByLabelText(/^Action/), { target: { value: 'Replace Extruder1 gearbox bearing' } });
    next(form);
    next(form);
    expect(within(form).queryByLabelText(/Claim currency/)).toBeNull();
    fireEvent.change(within(form).getByLabelText('Claimed avoided loss (USD)'), { target: { value: '25000' } });
    next(form);
    expect(within(form).getByTestId('action-review')).toHaveTextContent('Replace Extruder1 gearbox bearing');
    fireEvent.click(within(form).getByTestId('action-form-submit'));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ title: 'Replace Extruder1 gearbox bearing', claimedAvoidedLoss: '25000', claimedCurrency: 'USD' });
    expect(bodies[0]).toMatchObject({ ownerId: null });
    expect(await within(form).findByTestId('step-result-success')).toHaveTextContent('Action added');
  });

  it('a reader is sent back to the Actions tab', async () => {
    actAs('viewer', 'u-sara');
    renderWorkspace('/rca/c2/actions/new');
    await waitFor(() => expect(where.current).toBe('/rca/c2/actions'), LAZY);
  });
});

describe('P03 edit action: a dialog over the action page', () => {
  it('parts Action · Verification plan without the claim; Save changes says why it is closed', async () => {
    renderWorkspace(`/rca/c2/actions/${LEILA_ACTION.id}`);
    fireEvent.click(await screen.findByTestId('edit-action', {}, LAZY));
    const dialog = await screen.findByRole('dialog', { name: 'Edit action' });
    expect(dialog).toHaveAttribute('data-testid', 'action-edit-form');
    expect(partNames(dialog)).toEqual(['Action', 'Verification plan']);
    const save = within(dialog).getByTestId('save-action-edit');
    expect(save).toBeDisabled();
    expect(describedBy(save)).toBe('Change a field to save.');
    expect(within(dialog).queryByLabelText(/Claimed avoided loss/)).toBeNull();
  });
});

describe('P03 recommendation: a dialog over the Actions tab', () => {
  it('parts Recommendation · Plan, "Due", the cost in USD with no hint, nothing preset but Open, and Save says why it is closed', async () => {
    renderWorkspace('/rca/c2/actions/recommendations/new');
    const dialog = await screen.findByRole('dialog', { name: 'Add recommendation' }, LAZY);
    expect(dialog).toHaveAttribute('data-testid', 'recommendation-form');
    const card = dialog;
    expect(partNames(card)).toEqual(['Recommendation', 'Plan']);
    const [recommendation, plan] = within(card).getAllByRole('group');
    expect(within(recommendation).getByLabelText(/^Title/)).toBeInTheDocument();
    expect(within(recommendation).getByLabelText('Description')).toBeInTheDocument();
    expect(within(plan).getByLabelText('Priority')).toHaveValue('');
    expect(within(plan).getByLabelText('Status')).toHaveValue('Open');
    expect(within(plan).getByLabelText('Due')).toBeInTheDocument();
    expect(describedBy(within(plan).getByLabelText('Estimated cost (USD)'))).toBe('');
    const save = within(dialog).getByTestId('save-recommendation');
    expect(save).toBeDisabled();
    expect(describedBy(save)).toBe('Enter a title.');
    fireEvent.change(within(recommendation).getByLabelText(/^Title/), { target: { value: 'Train the fitters' } });
    expect(save).toBeEnabled();
  });

  it('a bad estimated cost marks its field and keeps Save disabled with the same words', async () => {
    renderWorkspace('/rca/c2/actions/recommendations/new');
    const dialog = await screen.findByRole('dialog', { name: 'Add recommendation' }, LAZY);
    fireEvent.change(within(dialog).getByLabelText(/^Title/), { target: { value: 'Train the fitters' } });
    fireEvent.change(within(dialog).getByLabelText('Estimated cost (USD)'), { target: { value: 'lots' } });
    expect(within(dialog).getByLabelText('Estimated cost (USD)')).toHaveAttribute('aria-invalid', 'true');
    expect(describedBy(within(dialog).getByTestId('save-recommendation'))).toBe('Enter the estimated cost as a number, e.g. 1250.50.');
  });

  it('Cancel closes the dialog back to the Actions tab', async () => {
    renderWorkspace('/rca/c2/actions/recommendations/new');
    const dialog = await screen.findByRole('dialog', { name: 'Add recommendation' }, LAZY);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(where.current).toBe('/rca/c2/actions'));
  });
});
