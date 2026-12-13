import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { NO_TOLERANCE, PROPOSED, renderBudgetRoutes, stubUncertainty, type Call } from './page38-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant', loading: false }) }));

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const PREVIEW = {
  combinedVariance: '0.25', covarianceTerm: '0', combinedStandardUncertainty: '0.5', coverageFactor: '2', expandedUncertainty: '1',
  contributions: [
    { index: 0, kind: 'meter', label: 'FT-101', contribution: '0.3', shareOfVariance: '0.36' },
    { index: 1, kind: 'scale', label: 'Packing scale', contribution: '0.4', shareOfVariance: '0.64' },
  ],
};

const next = () => screen.getByRole('button', { name: 'Next' });

/** Fills every step with valid values and stops on Review. */
async function walkToReview() {
  fireEvent.change(await screen.findByLabelText('Measurement boundary'), { target: { value: 'pellet_outlet' } });
  fireEvent.click(next());
  const [meter, scale] = screen.getAllByTestId('budget-component');
  fireEvent.change(within(meter).getByLabelText('Component'), { target: { value: 'FT-101' } });
  fireEvent.change(within(meter).getByLabelText('Standard uncertainty u (t)'), { target: { value: '0.3' } });
  fireEvent.change(within(scale).getByLabelText('Component'), { target: { value: 'Packing scale' } });
  fireEvent.change(within(scale).getByLabelText('Standard uncertainty u (t)'), { target: { value: '0.4' } });
  fireEvent.click(next());
  fireEvent.click(next());
  fireEvent.click(screen.getByTestId('budget-compute'));
  expect(await screen.findByTestId('budget-expanded')).toHaveTextContent('1 t');
  fireEvent.click(next());
  fireEvent.change(screen.getByLabelText('Calibration evidence'), { target: { value: 'CAL-1' } });
  fireEvent.change(screen.getByLabelText('Next review date'), { target: { value: '2027-06-01' } });
  fireEvent.blur(screen.getByLabelText('Next review date'));
  await waitFor(() => expect(next()).toBeEnabled());
  fireEvent.click(next());
}

describe('page 38 — New budget sub page (owner 13 Dec 2026)', () => {
  let calls: Call[];
  let proposeReply: () => Response;
  let unconfigure: () => void;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-13T08:00:00Z'));
    calls = []; actAs('production_engineer', 'leila');
    proposeReply = () => json(200, { ...PROPOSED, id: 'b9', boundary: 'pellet_outlet' });
    const post = (call: Call) => (call.url.pathname.endsWith('/preview') ? json(200, PREVIEW) : proposeReply());
    unconfigure = stubUncertainty({ budgets: () => [PROPOSED], tolerance: () => NO_TOLERANCE, post }, calls);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); actAs('SuperAdmin'); });

  it('header: the parent link to the unit’s list, the title and the unit; the six steps; the u heading explains itself on hover', async () => {
    renderBudgetRoutes();
    expect(await screen.findByRole('heading', { level: 1, name: 'New budget' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/measurement-uncertainty?unitId=unit-1');
    expect(await screen.findByTestId('budget-form-unit')).toHaveTextContent('HDPE line 1');
    expect(within(screen.getByTestId('step-indicator')).getAllByRole('button').map((b) => b.textContent)).toEqual([
      '1Boundary', '2Components', '3Correlations (optional)', '4Result', '5Evidence & dates', '6Review',
    ]);
    expect(screen.getByLabelText('Measurement boundary')).toHaveFocus();
    expect(screen.getByLabelText('Unit of measure')).toHaveValue('t');
    expect(screen.getByLabelText('Coverage factor k')).toHaveValue('2');
    fireEvent.change(screen.getByLabelText('Measurement boundary'), { target: { value: 'pellet_outlet' } });
    fireEvent.click(next());
    expect(screen.getByText('Standard uncertainty u (t)', { selector: 'span' })).toHaveAttribute('title', 'Standard uncertainty is one standard deviation, in t');
    expect(screen.queryByText(/one standard deviation/)).toBeNull();
  });

  it('each Next stays closed with the step’s own reason until its fields pass', async () => {
    renderBudgetRoutes();
    await screen.findByLabelText('Measurement boundary');
    expect(next()).toBeDisabled();
    expect(next()).toHaveAccessibleDescription('Name the boundary (letters, digits, _ . -).');
    fireEvent.change(screen.getByLabelText('Measurement boundary'), { target: { value: 'pellet outlet' } });
    expect(next()).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Measurement boundary'), { target: { value: 'pellet_outlet' } });
    fireEvent.click(next());
    expect(next()).toHaveAccessibleDescription('Every component needs a name and a standard uncertainty.');
    const rows = screen.getAllByTestId('budget-component');
    fireEvent.click(within(rows[1]).getByRole('button', { name: 'Remove' }));
    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled();
    expect(screen.getByText('A budget needs at least one component.')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Component'), { target: { value: 'FT-101' } });
    fireEvent.change(screen.getByLabelText('Standard uncertainty u (t)'), { target: { value: '0.3' } });
    fireEvent.click(next());
    expect(screen.getByRole('button', { name: 'Add correlation' })).toBeDisabled();
    expect(screen.getByText('Add a second component first.')).toBeVisible();
    expect(next()).toBeEnabled();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('Compute asks the server; Review shows what is sent; Propose posts the same body and ends on "Open budgets" at the new budget', async () => {
    renderBudgetRoutes();
    await walkToReview();
    const preview = calls.find((c) => c.url.pathname.endsWith('/uncertainty-budgets/preview'));
    expect(preview?.body).toEqual({
      components: [{ kind: 'meter', label: 'FT-101', standardUncertainty: '0.3' }, { kind: 'scale', label: 'Packing scale', standardUncertainty: '0.4', sensitivity: '-1' }],
      coverageFactor: '2',
    });
    const review = screen.getByTestId('budget-review');
    expect(review).toHaveTextContent(/Boundary:\s*pellet_outlet/);
    expect(review).toHaveTextContent(/Expanded uncertainty U:\s*1 t/);
    expect(review).toHaveTextContent(/Calibration evidence:\s*CAL-1/);
    expect(review).toHaveTextContent('Packing scale (Scale): u 0.4, c −1');
    fireEvent.click(screen.getByRole('button', { name: 'Propose budget' }));
    const result = await screen.findByTestId('step-result-success');
    expect(result).toHaveTextContent('Budget proposed for approval');
    const post = calls.find((c) => c.method === 'POST' && c.url.pathname.endsWith('/v2/uncertainty-budgets'));
    expect(post?.body).toMatchObject({ ...preview?.body, unitId: 'unit-1', boundary: 'pellet_outlet', uom: 't', calibrationRef: 'CAL-1', effectiveFrom: '2026-11-13T08:00:00.000Z' });
    expect(Object.keys(post?.body ?? {}).sort()).toEqual(['boundary', 'calibrationRef', 'components', 'coverageFactor', 'effectiveFrom', 'reviewDueAt', 'unitId', 'uom']);
    fireEvent.click(within(result).getByRole('link', { name: 'Open budgets' }));
    await waitFor(() => expect(screen.getByTestId('test-location')).toHaveTextContent('/measurement-uncertainty?unitId=unit-1#uncertainty-budget-b9'));
    expect(await screen.findByTestId('budget-section')).toBeInTheDocument();
  });

  it('a refusal shows the reason; Back returns to the Review step with the values kept', async () => {
    proposeReply = () => json(422, { code: 'VALIDATION_FAILED', message: 'The correlation matrix is not positive semi-definite.', retryable: false });
    renderBudgetRoutes();
    await walkToReview();
    fireEvent.click(screen.getByRole('button', { name: 'Propose budget' }));
    const alert = await screen.findByTestId('step-result-error');
    expect(alert).toHaveTextContent('The budget was not saved');
    fireEvent.click(within(alert).getByRole('button', { name: 'Back' }));
    expect(await screen.findByTestId('budget-review')).toHaveTextContent(/Boundary:\s*pellet_outlet/);
  });

  it('Cancel with typed values asks first; refused, the draft stays', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderBudgetRoutes();
    fireEvent.change(await screen.findByLabelText('Measurement boundary'), { target: { value: 'pellet_outlet' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(screen.getByLabelText('Measurement boundary')).toHaveValue('pellet_outlet');
    expect(screen.getByTestId('test-location')).toHaveTextContent('/measurement-uncertainty/new');
  });

  it('a role that cannot propose gets the No access state, no form', async () => {
    actAs('viewer', 'viewer-1');
    renderBudgetRoutes();
    expect(await screen.findByText('No access')).toBeInTheDocument();
    expect(screen.queryByTestId('budget-form')).toBeNull();
  });
});
