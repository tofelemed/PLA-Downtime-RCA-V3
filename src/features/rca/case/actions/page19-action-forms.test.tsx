import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { NOW } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace } from '../page19-render';
import { ACTION_ANSWERS, LEILA_ACTION } from './page19-actions-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

/** the tab is a lazy chunk: its first render may take longer than the default second under load */
const LAZY = { timeout: 15000 };
const partNames = (scope: HTMLElement) => within(scope).getAllByRole('group').map((group) => group.querySelector('legend')?.textContent);
const describedBy = (control: HTMLElement) => (control.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ');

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

describe('page 19 phase E: add action (ruling 37)', () => {
  it('titled parts Action · Verification plan · Claim, 40 px controls, and the baseline note as a field hint', async () => {
    renderWorkspace('/rca/c2/actions');
    const form = await screen.findByTestId('action-form', {}, LAZY);
    expect(partNames(form)).toEqual(['Action', 'Verification plan', 'Claim']);
    const [action, plan, claim] = within(form).getAllByRole('group');
    for (const label of ['Action', 'Owner', 'Type of action', 'Implements recommendation', 'Due']) expect(within(action).getByLabelText(new RegExp(`^${label}`))).toBeInTheDocument();
    for (const label of ['Verification method', 'Verifier', 'Verify from', 'Verify until', 'Baseline metric', 'Baseline lookback (days)']) expect(within(plan).getByLabelText(label)).toBeInTheDocument();
    for (const label of ['Claimed avoided loss', 'Claim currency']) expect(within(claim).getByLabelText(label)).toBeInTheDocument();
    expect(within(action).getByLabelText(/^Action/)).toHaveClass('h-10');
    expect(within(action).getByLabelText('Type of action')).toHaveClass('h-10');
    expect(within(form).queryByRole('button', { name: 'About Baseline metric' })).toBeNull();
    expect(describedBy(within(plan).getByLabelText('Baseline metric'))).toContain('Counted from the same-mode history before the verification window.');
  });

  it('"Add action" says why it is disabled: no title, then a verifier who owns the action', async () => {
    renderWorkspace('/rca/c2/actions');
    const form = await screen.findByTestId('action-form', {}, LAZY);
    const add = within(form).getByTestId('add-action');
    expect(add).toBeDisabled();
    expect(describedBy(add)).toBe("Enter the action's title.");
    fireEvent.change(within(form).getByLabelText(/^Action/), { target: { value: 'Check the coupling alignment' } });
    expect(add).toBeEnabled();
    expect(add).not.toHaveAttribute('aria-describedby');
    fireEvent.change(within(form).getByLabelText('Verifier'), { target: { value: 'u-farid' } });
    expect(add).toBeDisabled();
    expect(describedBy(add)).toMatch(/verifier/i);
  });

  it('USD only (owner decision 9): the claim currency offers "No currency" or "USD"; a 25,000 claim is sent in USD', async () => {
    const answer = vi.mocked(fetch);
    const bodies: unknown[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
      if (init?.method === 'POST') bodies.push(JSON.parse(String(init.body)));
      return answer(input, init);
    }));
    renderWorkspace('/rca/c2/actions');
    const form = await screen.findByTestId('action-form', {}, LAZY);
    const currency = within(form).getByLabelText('Claim currency');
    expect(within(currency).getAllByRole('option').map((option) => option.textContent)).toEqual(['No currency', 'USD']);
    fireEvent.change(within(form).getByLabelText(/^Action/), { target: { value: 'Replace Extruder1 gearbox bearing' } });
    fireEvent.change(within(form).getByLabelText('Claimed avoided loss'), { target: { value: '25000' } });
    fireEvent.change(currency, { target: { value: 'USD' } });
    fireEvent.click(within(form).getByTestId('add-action'));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ title: 'Replace Extruder1 gearbox bearing', claimedAvoidedLoss: '25000', claimedCurrency: 'USD' });
  });
});

describe('page 19 phase E: edit action (ruling 37)', () => {
  it('the same parts without the claim; Save changes says why it is disabled', async () => {
    renderWorkspace('/rca/c2/actions');
    const row = (await screen.findByText(LEILA_ACTION.title, { selector: 'h3' }, LAZY)).closest('li') as HTMLElement;
    fireEvent.click(within(row).getByTestId('edit-action'));
    const form = within(row).getByTestId('action-edit-form');
    expect(partNames(form)).toEqual(['Action', 'Verification plan']);
    const save = within(form).getByTestId('save-action-edit');
    expect(save).toBeDisabled();
    expect(describedBy(save)).toBe('Change a field to save.');
    expect(within(form).getByLabelText(/^Action/)).toHaveClass('h-10');
  });
});

describe('page 19 phase E: recommendation form (ruling 38; Ask 7)', () => {
  it('parts Recommendation · Plan, "Due", the cost hint, and Save says why it is disabled', async () => {
    renderWorkspace('/rca/c2/actions/recommendations/new');
    const card = await screen.findByTestId('recommendation-form', {}, LAZY);
    expect(partNames(card)).toEqual(['Recommendation', 'Plan']);
    const [recommendation, plan] = within(card).getAllByRole('group');
    expect(within(recommendation).getByLabelText(/^Title/)).toBeInTheDocument();
    expect(within(recommendation).getByLabelText('Description')).toBeInTheDocument();
    for (const label of ['Priority', 'Status', 'Owner', 'Due', 'Estimated cost']) expect(within(plan).getByLabelText(label)).toHaveClass('h-10');
    expect(within(card).queryByLabelText('Due date')).toBeNull();
    expect(describedBy(within(plan).getByLabelText('Estimated cost'))).toContain('No currency is recorded with it.');
    const save = within(card).getByTestId('save-recommendation');
    expect(save).toBeDisabled();
    expect(describedBy(save)).toBe('Enter a title.');
    fireEvent.change(within(recommendation).getByLabelText(/^Title/), { target: { value: 'Train the fitters' } });
    expect(save).toBeEnabled();
  });

  it('a bad estimated cost marks its field and keeps Save disabled with the same words', async () => {
    renderWorkspace('/rca/c2/actions/recommendations/new');
    const card = await screen.findByTestId('recommendation-form', {}, LAZY);
    fireEvent.change(within(card).getByLabelText(/^Title/), { target: { value: 'Train the fitters' } });
    fireEvent.change(within(card).getByLabelText('Estimated cost'), { target: { value: 'lots' } });
    expect(within(card).getByLabelText('Estimated cost')).toHaveAttribute('aria-invalid', 'true');
    expect(describedBy(within(card).getByTestId('save-recommendation'))).toBe('Enter the estimated cost as a number, e.g. 1250.50.');
  });
});
