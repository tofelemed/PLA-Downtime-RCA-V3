import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { ToleranceJustificationView } from '@/api/v2/types/reconciliation';
import type { PolicyVersionView } from '@/api/v2/types/plant-policies';
import type { ToleranceInForceView, UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { actAs } from '@/test/acting-user';
import { IN_FORCE, NO_TOLERANCE, renderUncertainty, stubUncertainty, toleranceVersion, type Call } from './page38-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant', loading: false }) }));

const JUSTIFICATION: ToleranceJustificationView = {
  budgetId: 'b2', found: true, unitId: 'unit-1', boundary: 'reactor_outlet', uom: 't', combinedStandardUncertainty: '4.24264069', coverageFactor: '2',
  expandedUncertainty: '8.48528137', calibrationRef: 'CAL', reviewDueAt: '2028-01-01T00:00:00Z', reviewOverdue: false, valueMatchesExpandedUncertainty: true,
};

const ABSOLUTE: ToleranceInForceView = {
  ...NO_TOLERANCE, policyId: 'p3', version: 3, scope: 'unit', mode: 'absolute', value: 8.48528137, effectiveFrom: '2026-10-14T02:30:00Z',
  uncertaintyBudgetId: 'b2', justification: JUSTIFICATION, uom: 't',
};

const MISMATCH = 'No longer matches its budget (U = 9 t): adopt the budget again or set a new tolerance.';
const GONE = 'Its budget no longer exists: set a new tolerance.';

/** Owner D31 (UI review 38.7) and the 38.6 backend item: the tolerance line names a stale tolerance and its unit. */
describe('page 38 — the tolerance line (owner D31)', () => {
  let tolerance: ToleranceInForceView | null;
  let budgets: UncertaintyBudgetView[];
  let unconfigure: () => void;
  let drafts: PolicyVersionView[];
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-13T08:00:00Z'));
    tolerance = ABSOLUTE; budgets = [IN_FORCE]; drafts = []; actAs('production_engineer', 'leila');
    const calls: Call[] = [];
    unconfigure = stubUncertainty({ budgets: () => budgets, tolerance: () => tolerance, drafts: () => drafts }, calls);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); vi.useRealTimers(); actAs('SuperAdmin'); });

  it('38.7: a tolerance that still equals its budget’s U reads as before, with no warning', async () => {
    renderUncertainty();
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent('Tolerance in force: absolute 8.485 t · from reactor_outlet · version 3 since 14 Oct 06:00');
    expect(screen.queryByTestId('tolerance-stale')).toBeNull();
  });

  it('38.7: no longer equal to its budget’s U — a "!" after the line names U and the way out (owner P01 D4)', async () => {
    tolerance = { ...ABSOLUTE, justification: { ...JUSTIFICATION, expandedUncertainty: '9', valueMatchesExpandedUncertainty: false } };
    renderUncertainty();
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent('Tolerance in force: absolute 8.485 t · from reactor_outlet · version 3 since 14 Oct 06:00');
    const warning = screen.getByTestId('tolerance-stale');
    expect(warning).toHaveAttribute('aria-label', MISMATCH);
    expect(warning).toHaveClass('text-status-warning-fg');
    expect(warning.querySelector('svg')).not.toBeNull();
    expect(screen.queryByText(MISMATCH)).toBeNull();
  });

  it('38.7: the budget is gone — the warning says so and the line names no budget it cannot show', async () => {
    tolerance = { ...ABSOLUTE, value: 2, justification: { ...JUSTIFICATION, found: false, boundary: null, uom: null, expandedUncertainty: null, valueMatchesExpandedUncertainty: false } };
    budgets = [];
    renderUncertainty();
    const line = await screen.findByTestId('tolerance-in-force');
    expect(line).toHaveTextContent(/^Tolerance in force: absolute 2 t · version 3 since 14 Oct 06:00$/);
    expect(line).not.toHaveTextContent('not from a budget');
    expect(screen.getByTestId('tolerance-stale')).toHaveAttribute('aria-label', GONE);
  });

  it('38.6: an absolute tolerance that names no budget shows the unit’s unit of measure', async () => {
    tolerance = { ...ABSOLUTE, value: 2, uncertaintyBudgetId: null, justification: null, uom: 't' };
    renderUncertainty();
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent(/^Tolerance in force: absolute 2 t · not from a budget · version 3 since 14 Oct 06:00$/);
    expect(screen.queryByTestId('tolerance-stale')).toBeNull();
  });

  it('38.6 + 6.4c: no profile unit in force reads "unit of measure not set", never a guessed unit', async () => {
    tolerance = { ...ABSOLUTE, value: 2, uncertaintyBudgetId: null, justification: null, uom: null };
    renderUncertainty();
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent(/^Tolerance in force: absolute 2 \(unit of measure not set\) · not from a budget · version/);
  });

  it('M1: when the tolerance in force cannot be read, the unit’s pending tolerance drafts still show', async () => {
    tolerance = null; drafts = [toleranceVersion({ id: 'tol-2', version: 2, state: 'proposed', basedOnId: 'tol-1', createdBy: 'leila' })];
    renderUncertainty();
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent('The unit’s tolerance in force could not be read.');
    expect(await screen.findByTestId('policy-pending')).toHaveTextContent('Version 2 — awaiting approval');
  });
});
