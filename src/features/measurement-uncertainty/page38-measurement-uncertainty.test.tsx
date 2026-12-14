import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ToleranceInForceView, UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { actAs } from '@/test/acting-user';
import { ENDED, IN_FORCE, NO_TOLERANCE, PROPOSED, renderUncertainty, stubUncertainty, type Call } from './page38-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant', loading: false }) }));

const header = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
const unitField = () => screen.getByTestId('budget-unit');
const card = () => screen.getByTestId('budget-section');

describe('page 38 — Measurement uncertainty: header, card, budgets', () => {
  let budgets: UncertaintyBudgetView[] | null;
  let tolerance: ToleranceInForceView;
  let calls: Call[];
  let unconfigure: () => void;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-13T08:00:00Z'));
    budgets = [PROPOSED]; tolerance = NO_TOLERANCE; calls = []; actAs('production_engineer', 'leila');
    unconfigure = stubUncertainty({ budgets: () => budgets, tolerance: () => tolerance }, calls);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); vi.useRealTimers(); actAs('SuperAdmin'); });

  it('header: the eyebrow above the title; the Unit dropdown and "New budget" top right; no band row', async () => {
    renderUncertainty(); await screen.findByTestId('budget-card');
    expect(within(header()).getByText('Daily operations')).toBeInTheDocument();
    expect(within(header()).getByRole('heading', { level: 1, name: 'Measurement uncertainty' })).toBeInTheDocument();
    expect(header()).toContainElement(unitField());
    expect(within(header()).getByRole('link', { name: 'New budget' })).toHaveAttribute('href', '/measurement-uncertainty/new?unitId=unit-1');
    expect(screen.queryByRole('group', { name: 'Measurement uncertainty scope' })).toBeNull();
  });

  it('header: a reader gets the Unit dropdown only', async () => {
    actAs('viewer', 'viewer-1');
    renderUncertainty(); await screen.findByTestId('budget-card');
    expect(header()).toContainElement(unitField());
    expect(within(header()).queryByRole('link', { name: 'New budget' })).toBeNull();
  });

  it('unit: the field reads the first unit; the address picks another and a choice replaces it', async () => {
    const first = renderUncertainty(); await screen.findByTestId('budget-card');
    expect(within(unitField()).getByRole('combobox', { name: 'Unit' })).toHaveAttribute('placeholder', 'HDPE line 1');
    expect(screen.queryByText('Unit', { selector: 'label' })).toBeNull();
    first.unmount();
    renderUncertainty('/measurement-uncertainty?unitId=unit-2'); await screen.findByTestId('budget-card');
    expect(within(unitField()).getByRole('combobox', { name: 'Unit' })).toHaveAttribute('placeholder', 'HDPE line 2');
    expect(calls.some((c) => c.url.pathname.endsWith('/uncertainty-budgets') && c.url.searchParams.get('unitId') === 'unit-2')).toBe(true);
    fireEvent.click(within(unitField()).getByRole('button', { name: 'Open the unit list' }));
    fireEvent.click(screen.getByRole('option', { name: 'HDPE line 1' }));
    await waitFor(() => expect(screen.getByTestId('test-location')).toHaveTextContent('?unitId=unit-1'));
  });

  it('card: "Uncertainty budgets" framed, only the help in its head, at its right end; no count', async () => {
    renderUncertainty(); await screen.findByTestId('budget-card');
    expect(within(card()).getByRole('heading', { level: 2, name: 'Uncertainty budgets' })).toBeInTheDocument();
    const head = within(card()).getByTestId('section-head');
    const buttons = within(head).getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual(['About this card: Uncertainty budgets']);
    expect(within(head).getByTestId('section-head-end')).toContainElement(buttons[0]);
    expect(screen.queryByTestId('budget-count')).toBeNull();
  });

  it('blocks: two budgets, no frame of their own, each keeps its anchor', async () => {
    budgets = [PROPOSED, IN_FORCE];
    renderUncertainty();
    const blocks = await screen.findAllByTestId('budget-card');
    expect(blocks).toHaveLength(2);
    for (const block of blocks) expect(block.className).not.toMatch(/\bborder\b/);
    expect(document.getElementById('uncertainty-budget-b1')).toContainElement(blocks[0]);
    expect(document.getElementById('uncertainty-budget-b2')).toContainElement(blocks[1]);
  });

  it('state badges: tone, glyph and one word each', async () => {
    const rejected = { ...PROPOSED, id: 'b4', state: 'rejected' };
    const future = { ...IN_FORCE, id: 'b5', inForce: false, effectiveTo: null };
    budgets = [PROPOSED, IN_FORCE, ENDED, rejected, future];
    renderUncertainty(); await screen.findAllByTestId('budget-card');
    const badges = screen.getAllByTestId('budget-state');
    expect(badges.map((b) => [b.textContent, b.getAttribute('data-tone')])).toEqual([
      ['Waiting for approval', 'info'], ['In force', 'success'], ['Ended', 'neutral'], ['Rejected', 'neutral'], ['Approved, not yet in force', 'info'],
    ]);
    expect(badges[0].querySelector('svg')).not.toBeNull();
  });

  it('inputs (Ask 1): the shared table with units in the headings, a true minus, "Not available", the correlation', async () => {
    budgets = [IN_FORCE];
    renderUncertainty(); const block = await screen.findByTestId('budget-card');
    expect(within(block).getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Component', 'Kind', 'Standard uncertainty u (t)', 'Sensitivity c', 'Contribution |c·u| (t)', 'Share of variance',
    ]);
    // UI review 38.1: the uppercase header keeps the symbols and the tonne in their own case
    const symbols = within(block).getAllByRole('columnheader').map((h) => h.querySelector('span.normal-case')?.textContent ?? null);
    expect(symbols).toEqual([null, null, 'u (t)', 'c', '|c·u| (t)', null]);
    expect(within(block).getByRole('columnheader', { name: 'Standard uncertainty u (t)' })).toBeInTheDocument();
    expect(within(block).getByRole('columnheader', { name: 'Contribution |c·u| (t)' })).toBeInTheDocument();
    const scale = within(block).getAllByRole('row')[2];
    expect(within(scale).getByRole('cell', { name: '−1' })).toBeInTheDocument();
    expect(within(scale).getByText('Not available')).toBeInTheDocument();
    expect(within(block).getByText('Correlated: FT-101 and Packing scale, r = 0.5')).toBeInTheDocument();
  });

  it('decision times (Ask 1) and dates in the short plant form, with the year outside the current plant year', async () => {
    budgets = [IN_FORCE];
    renderUncertainty(); const block = await screen.findByTestId('budget-card');
    expect(within(block).getByTestId('budget-decision')).toHaveTextContent(/^Proposed by .+ · 1 Jan 2027 03:30 · approved by .+ · 1 Jan 2027 04:30/);
    expect(within(block).getByTestId('budget-span')).toHaveTextContent('From 1 Jan 2027 03:30');
    expect(within(block).getByTestId('budget-evidence')).toHaveTextContent('Review due 1 Jan 2028');
  });

  it('tolerance in force (Ask 2): the version, its value and the budget it came from; the badge on that budget', async () => {
    budgets = [IN_FORCE, PROPOSED];
    tolerance = { ...NO_TOLERANCE, policyId: 'p3', version: 3, scope: 'unit', mode: 'absolute', value: 8.48528137, effectiveFrom: '2026-10-14T02:30:00Z', uncertaintyBudgetId: 'b2',
      justification: { budgetId: 'b2', found: true, unitId: 'unit-1', boundary: 'reactor_outlet', uom: 't', combinedStandardUncertainty: '4.24264069', coverageFactor: '2', expandedUncertainty: '8.48528137', calibrationRef: 'CAL', reviewDueAt: '2028-01-01T00:00:00Z', reviewOverdue: false, valueMatchesExpandedUncertainty: true } };
    renderUncertainty(); await screen.findAllByTestId('budget-card');
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent('Tolerance in force: absolute 8.485 t · from reactor_outlet · version 3 since 14 Oct 06:00');
    const [adopted, other] = screen.getAllByTestId('budget-card');
    expect(within(adopted).getByTestId('budget-adopted-badge')).toHaveAttribute('data-tone', 'neutral');
    expect(within(other).queryByTestId('budget-adopted-badge')).toBeNull();
  });

  it('tolerance in force: none yet, and a plant-wide percent not from a budget', async () => {
    const first = renderUncertainty();
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent('Tolerance in force: none (zero)');
    first.unmount();
    tolerance = { ...NO_TOLERANCE, policyId: 'p2', version: 2, scope: 'plant', mode: 'percent', value: 5, effectiveFrom: '2026-10-14T02:30:00Z' };
    renderUncertainty();
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent('Tolerance in force: 5 % · not from a budget · plant-wide version 2 since 14 Oct 06:00');
  });

  it('tolerance in force (UI review 38.2): a version in force from the start reads without "since"', async () => {
    tolerance = { ...NO_TOLERANCE, policyId: 'p1', version: 1, scope: 'plant', effectiveFrom: '1970-01-01T00:00:00.000Z' };
    renderUncertainty();
    expect(await screen.findByTestId('tolerance-in-force')).toHaveTextContent(/^Tolerance in force: none \(zero\) · plant-wide version 1$/);
    // UI review 38.11: "version" and its number never part at the end of a line
    expect(screen.getByTestId('tolerance-in-force').textContent).toContain('version\u00a01');
    expect(screen.getByTestId('tolerance-in-force')).not.toHaveTextContent(/since|1970/);
  });

  it('empty: says what is missing in one line; a failure shows Retry, not the empty text', async () => {
    budgets = [];
    const first = renderUncertainty();
    const empty = await screen.findByTestId('budget-empty');
    expect(empty).toHaveTextContent(/^No uncertainty budget for this unit$/);
    expect(screen.queryByText(/stays at zero/)).toBeNull();
    first.unmount();
    budgets = null;
    renderUncertainty();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByTestId('budget-empty')).toBeNull();
  });

  it('help: the formulas only (u_c, U = k·u_c) and how U becomes the tolerance; no "server"', async () => {
    renderUncertainty(); await screen.findByTestId('budget-card');
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Uncertainty budgets' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('u_c = √');
    expect(dialog).toHaveTextContent('U = k·u_c');
    expect(dialog).toHaveTextContent('makes U the unit’s absolute tolerance');
    expect(dialog).not.toHaveTextContent(/States|Who does what|Data basis|server/i);
  });
});
