import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { PolicyVersionView } from '@/api/v2/types/plant-policies';
import type { ToleranceInForceView, UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { actAs } from '@/test/acting-user';
import { IN_FORCE, NO_TOLERANCE, PROPOSED, renderUncertainty, stubUncertainty, toleranceVersion, viewport, type Call } from './page38-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const SOD = 'You authored this: another approver must approve it (separation of duties).';

describe('page 38 — steps, the new budget and phones', () => {
  let budgets: UncertaintyBudgetView[];
  let tolerance: ToleranceInForceView;
  let calls: Call[];
  let drafts: PolicyVersionView[];
  let unconfigure: () => void;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-13T08:00:00Z'));
    budgets = [PROPOSED]; tolerance = NO_TOLERANCE; calls = []; drafts = []; actAs('production_engineer', 'leila');
    unconfigure = stubUncertainty({ budgets: () => budgets, tolerance: () => tolerance, drafts: () => drafts }, calls);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); actAs('SuperAdmin'); });

  it.each(['viewer', 'production_accountant'])('%s gets neither Approve nor Reject on a waiting budget', async (role) => {
    actAs(role, 'reader');
    renderUncertainty(); await screen.findByTestId('budget-card');
    expect(screen.queryByTestId('budget-approve')).toBeNull();
    expect(screen.queryByTestId('budget-reject')).toBeNull();
  });

  it('the metrology approver decides: both enabled and outline; the author sees both disabled with the reason beside them', async () => {
    actAs('metrology_approver', 'checker-1');
    const first = renderUncertainty();
    const approve = await screen.findByTestId('budget-approve');
    expect(approve).toBeEnabled();
    expect(screen.getByTestId('budget-reject')).toBeEnabled();
    expect(within(screen.getByTestId('budget-card')).queryByText(SOD)).toBeNull();
    first.unmount();
    actAs('metrology_approver', 'author-1');
    renderUncertainty();
    expect(await screen.findByTestId('budget-approve')).toBeDisabled();
    expect(screen.getByTestId('budget-reject')).toBeDisabled();
    expect(screen.getByText(SOD)).toBeVisible();
    expect(screen.getByTestId('budget-approve')).toHaveAccessibleDescription(SOD);
  });

  it('adopt: for production accounting on a budget in force; disabled with its reason for the author or past the review; absent on a waiting budget', async () => {
    actAs('production_accountant', 'sara');
    budgets = [IN_FORCE];
    const first = renderUncertainty();
    expect(await screen.findByTestId('budget-adopt')).toBeEnabled();
    first.unmount();
    actAs('production_accountant', 'author-1');
    const own = renderUncertainty();
    expect(await screen.findByTestId('budget-adopt')).toBeDisabled();
    expect(screen.getByText('You wrote this budget: someone else adopts it as the tolerance.')).toBeVisible();
    own.unmount();
    actAs('production_accountant', 'sara');
    budgets = [{ ...IN_FORCE, reviewOverdue: true }];
    const overdue = renderUncertainty();
    expect(await screen.findByTestId('budget-adopt')).toBeDisabled();
    expect(screen.getByText('The review date has passed: review the budget before using it as the tolerance.')).toBeVisible();
    overdue.unmount();
    budgets = [PROPOSED];
    renderUncertainty(); await screen.findByTestId('budget-card');
    expect(screen.queryByTestId('budget-adopt')).toBeNull();
  });

  it('adopt (UI review 38.3): disabled with its reason on the budget that is already the unit’s tolerance', async () => {
    actAs('production_accountant', 'sara');
    budgets = [IN_FORCE];
    tolerance = { ...NO_TOLERANCE, policyId: 'p3', version: 3, scope: 'unit', mode: 'absolute', value: 8.48528137, effectiveFrom: '2026-10-14T02:30:00Z', uncertaintyBudgetId: 'b2', justification: null };
    renderUncertainty();
    await screen.findByTestId('budget-adopted-badge');
    const adopt = screen.getByTestId('budget-adopt');
    expect(adopt).toBeDisabled();
    expect(screen.getByText("This budget is already the unit's tolerance.")).toBeVisible();
    expect(adopt).toHaveAccessibleDescription("This budget is already the unit's tolerance.");
  });

  it('adopt (ledger 6.2): disabled with its reason while this budget’s adoption waits for a second person', async () => {
    actAs('production_accountant', 'david');
    budgets = [IN_FORCE];
    drafts = [toleranceVersion({ id: 'tol-2', version: 2, state: 'proposed', basedOnId: 'tol-1', createdBy: 'sara', body: { ...toleranceVersion().body, mode: 'absolute', value: 8.48528137, uncertaintyBudgetId: 'b2' } })];
    renderUncertainty();
    await screen.findByText('Version 2 — awaiting approval');
    const adopt = screen.getByTestId('budget-adopt');
    await waitFor(() => expect(adopt).toBeDisabled());
    expect(adopt).toHaveAccessibleDescription('Its adoption is waiting for a second person to approve it.');
  });

  it.each([['Calibration renewed', { notes: 'Calibration renewed' }], ['', {}]])('adoption note (Ask 3) "%s" posts %o', async (note, body) => {
    actAs('production_accountant', 'sara');
    budgets = [IN_FORCE];
    renderUncertainty(); fireEvent.click(await screen.findByTestId('budget-adopt'));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByLabelText('Note (optional)')).toBeInTheDocument();
    if (note) fireEvent.change(screen.getByTestId('budget-adopt-note'), { target: { value: note } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use as tolerance' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.url.pathname).toMatch(/\/uncertainty-budgets\/b2\/adopt-as-tolerance$/);
    expect(post?.body).toEqual(body);
  });

  it('adopting proposes the tolerance (C02): "Sent for approval", the pending version waits for a second person; another accountant sees Approve', async () => {
    const adopted = toleranceVersion({ id: 'tol-2', version: 2, state: 'proposed', basedOnId: 'tol-1', createdBy: 'sara', body: { ...toleranceVersion().body, mode: 'absolute', value: 8.48528137, uncertaintyBudgetId: 'b2' } });
    actAs('production_accountant', 'sara');
    budgets = [IN_FORCE];
    const first = renderUncertainty();
    fireEvent.click(await screen.findByTestId('budget-adopt'));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('is sent for approval');
    drafts = [adopted];
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use as tolerance' }));
    expect(await screen.findByTestId('budget-adopted')).toHaveTextContent('Sent for approval — a second person approves it before it applies');
    expect(await screen.findByText('Version 2 — awaiting approval')).toBeInTheDocument();
    expect(screen.getByTestId('policy-waiting')).toHaveTextContent('Waiting for a second person');
    first.unmount();
    actAs('production_accountant', 'david');
    renderUncertainty();
    expect(await screen.findByText('Version 2 — awaiting approval')).toBeInTheDocument();
    expect(await screen.findByTestId('policy-approve')).toBeInTheDocument();
  });

  it('one primary in the card: "New budget"', async () => {
    actAs('SuperAdmin', 'admin');
    budgets = [PROPOSED, IN_FORCE];
    renderUncertainty(); await screen.findAllByTestId('budget-card');
    const filled = Array.from(screen.getByTestId('budget-section').querySelectorAll('button')).filter((b) => b.className.split(' ').includes('bg-primary'));
    expect(filled.map((b) => b.textContent)).toEqual(['New budget']);
  });

  it('form: titled parts, "Unit of measure", 40 px kind selects, disabled reasons, the danger border on a bad row', async () => {
    renderUncertainty(); fireEvent.click(await screen.findByTestId('budget-new'));
    const form = screen.getByTestId('budget-form');
    expect(within(form).getByRole('heading', { name: 'New uncertainty budget' })).toBeInTheDocument();
    const parts = ['Boundary', 'Components', 'Correlations (optional)', 'Result', 'Evidence and dates'];
    expect(Array.from(form.querySelectorAll('legend')).map((l) => l.textContent ?? '').filter((text) => parts.includes(text))).toEqual(parts);
    expect(within(form).getByLabelText('Unit of measure')).toBeInTheDocument();
    for (const kind of within(form).getAllByLabelText('Kind')) expect(kind.className).toContain('h-10');
    const rows = within(form).getAllByTestId('budget-component');
    fireEvent.click(within(rows[1]).getByRole('button', { name: 'Remove' }));
    expect(within(form).getByRole('button', { name: 'Remove' })).toBeDisabled();
    expect(within(form).getByText('A budget needs at least one component.')).toBeVisible();
    expect(within(form).getByRole('button', { name: 'Add correlation' })).toBeDisabled();
    expect(within(form).getByText('Add a second component first.')).toBeVisible();
    fireEvent.click(screen.getByTestId('budget-save'));
    expect(await within(form).findByText('Every component needs a name and a standard uncertainty')).toBeVisible();
    expect(within(form).getByLabelText('Component')).toHaveAttribute('aria-invalid', 'true');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('while the form is open "New budget" is hidden and the form has the focus; Cancel brings it back (fix round 2, 38.9)', async () => {
    renderUncertainty(); fireEvent.click(await screen.findByTestId('budget-new'));
    const form = screen.getByTestId('budget-form');
    expect(screen.queryByTestId('budget-new')).toBeNull();
    expect(within(form).getByLabelText('Measurement boundary')).toHaveFocus();
    const filled = Array.from(document.querySelectorAll('button')).filter((b) => b.className.split(' ').includes('bg-primary'));
    expect(filled.map((b) => b.textContent)).toEqual(['Propose budget']);
    fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByTestId('budget-new')).toBeEnabled();
    expect(screen.queryByTestId('budget-form')).toBeNull();
  });

  it('component rows: one heading row from 640 px and a label above each field below it; placeholders only as examples (fix round 2, 38.10)', async () => {
    renderUncertainty(); fireEvent.click(await screen.findByTestId('budget-new'));
    const editor = screen.getByTestId('budget-components');
    const head = within(editor).getByTestId('budget-component-head');
    expect(head).toHaveClass('hidden', 'sm:grid');
    expect(head).toHaveAttribute('aria-hidden', 'true');
    expect(Array.from(head.children).map((cell) => cell.textContent)).toEqual(['Kind', 'Component', 'Standard uncertainty u (t)', 'Sensitivity c', '']);
    const [first, second] = within(editor).getAllByTestId('budget-component');
    for (const row of [first, second]) {
      const labels = Array.from(row.querySelectorAll('label'));
      expect(labels.map((label) => label.textContent)).toEqual(['Kind', 'Component', 'Standard uncertainty u (t)', 'Sensitivity c']);
      for (const label of labels) expect(label).toHaveClass('sm:sr-only');
    }
    expect(within(first).getByLabelText('Standard uncertainty u (t)')).not.toHaveAttribute('placeholder');
    expect(within(first).getByLabelText('Sensitivity c')).toHaveAttribute('placeholder', '1');
    fireEvent.change(screen.getByLabelText('Unit of measure'), { target: { value: '' } });
    expect(Array.from(head.children).map((cell) => cell.textContent)[2]).toBe('Standard uncertainty u');
  });

  it('unsaved draft: choosing another unit asks first; refused, the draft and the unit stay', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderUncertainty(); fireEvent.click(await screen.findByTestId('budget-new'));
    fireEvent.change(screen.getByLabelText('Measurement boundary'), { target: { value: 'pellet_outlet' } });
    const band = screen.getByRole('group', { name: 'Measurement uncertainty scope' });
    fireEvent.click(within(band).getByRole('button', { name: 'Open the unit list' }));
    fireEvent.click(screen.getByRole('option', { name: 'HDPE line 2' }));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(screen.getByLabelText('Measurement boundary')).toHaveValue('pellet_outlet');
    expect(screen.getByTestId('test-location')).not.toHaveTextContent('unit-2');
  });

  it('phones: the components table is one column of stacked rows', async () => {
    vi.stubGlobal('matchMedia', viewport(390));
    budgets = [IN_FORCE];
    renderUncertainty(); const block = await screen.findByTestId('budget-card');
    expect(within(block).getAllByRole('columnheader')).toHaveLength(1);
    expect(within(block).getAllByTestId('component-stacked')[0]).toHaveTextContent('u 3.000 t · c 1 · |c·u| 3.000 t');
  });
});
