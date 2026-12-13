import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { actAs } from '@/test/acting-user';
import { periodStopsHref } from './coding/period-stops-href';
import { DAY, DETAIL, envelope, installPage10Server, json, P29, recon, renderPage10, SLA, slice, summaryOf, WATERFALL, type Json, type Page10Server } from './page10-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { PeriodPage } = await import('./period-page');

let server: Page10Server;
const BASE = '/plans/plan1/periods/p29';
const open = (path = BASE) => renderPage10(<PeriodPage />, path);
const ready = () => screen.findByTestId('loss-statement');
const reply = (suffix: string, body: unknown) => {
  server.replies[suffix] = () => json(body);
};
const draft = (patch: Json = {}) => recon({ publishedRevision: null, statement: null, baseRunId: null, ...patch }, { lifecycle: 'draft', revision: 1, id: 'rev1', submittedBy: null, approvedBy: null });

describe('page 10 — Period accounting: tabs (owner P02)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('13 · period statement help', async () => {
    const user = userEvent.setup();
    open();
    await ready();
    await user.click(screen.getByRole('button', { name: 'About this card: Accounting result' }));
    const dialog = screen.getByRole('dialog', { name: 'About the accounting result' });
    // owner 13 Dec 2026: the "?" holds the formula only
    // a declared period adds how a loss line is sized (P02)
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['How the figures fit together', 'Declared basis']);
    for (const text of ['Include drafts', 'Approved only', 'selected units']) expect(dialog).not.toHaveTextContent(text);
    expect(dialog.textContent).not.toMatch(/engine/i);
  });

  it('14 · Close checks: Unaccounted against the tolerance, the grid\'s residual word in the labels, the OT identity as a row', async () => {
    // UI review 10.1: the residual state is the period summary's (the grid's field), not a slice flag
    server.reconciliation = () => json(recon({ slices: [slice(['capacity_not_applicable'])] }));
    server.summary = () => [summaryOf(P29, 'balanced')];
    const first = open();
    await ready();
    const unaccounted = await screen.findByTestId('close-check-unaccounted');
    expect(unaccounted).toHaveTextContent('tolerance none');
    await waitFor(() => expect(unaccounted).toHaveAttribute('data-tone', 'success'));
    const state = within(screen.getByTestId('period-labels')).getByTestId('residual-state');
    expect(state).toHaveTextContent('Balanced');
    expect(state).toHaveAttribute('data-tone', 'success');
    // owner P02: the "0 t" checks and the capacity text of a declared period are gone
    expect(screen.queryByTestId('slice-checks')).toBeNull();
    expect(screen.queryByTestId('statement-notices')).toBeNull();
    expect(document.body.textContent).not.toMatch(/Capacity figures not available/);
    expect(screen.getByTestId('close-check-ot-identity')).toHaveAttribute('data-tone', 'success');
    first.unmount();
    server.reconciliation = () => json(recon({ slices: [slice(['unaccounted', 'declared_identity_mismatch'])] }));
    server.summary = () => [summaryOf(P29, 'unaccounted')];
    open();
    await ready();
    await waitFor(() => expect(screen.getByTestId('close-check-unaccounted')).toHaveAttribute('data-tone', 'danger'));
    expect(within(screen.getByTestId('period-labels')).getByTestId('residual-state')).toHaveTextContent('Unaccounted');
    const identity = screen.getByTestId('close-check-ot-identity');
    expect(identity).toHaveAttribute('data-tone', 'warning');
    expect(identity).toHaveTextContent('review');
  });

  it('15 · the stops cross-check opens the period\'s stops', async () => {
    open();
    await ready();
    const link = screen.getByTestId('stops-cross-check');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', periodStopsHref({ unitId: 'u1', utcStart: P29.utcStart as string, utcEnd: P29.utcEnd as string }, 'all'));
    expect(link).toHaveTextContent('Stops cross-check: 41.5 t recorded in stops');
  });

  it('16 · loss lines as one table; the Waterfall view without its bar table, its gaps behind the card\'s one "!"', async () => {
    const user = userEvent.setup();
    server.reconciliation = () => json(draft({ candidates: [{ lossLineId: 'l1', autoKey: 'k1', sliceId: 's1', kind: 'availability', quantity: '4', basis: 'planning_rate', reasonCodeId: null, impactCodeId: null, causeEventId: 'e1', state: 'proposed', effectiveQuantity: '4', derivation: null }], statement: recon().statement }));
    server.replies['/reports/waterfall'] = () => json({ ...WATERFALL, closes: false, excluded: [{ periodId: 'p29', sliceId: 's2', reason: 'no_target' }] });
    open();
    await ready();
    const notCoded = await screen.findByTestId('line-not-coded');
    expect(notCoded).toHaveAttribute('data-tone', 'warning');
    const lines = screen.getByTestId('loss-line-editor');
    expect(within(lines).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Kind', 'Quantity (t)', 'Reason', 'Source', 'State', 'Decision', 'Investigation']);
    const save = screen.getByTestId('save-lines');
    expect(save).toBeDisabled();
    expect(document.getElementById(save.getAttribute('aria-describedby') ?? '')).toHaveTextContent('No unsaved changes.');
    expect(within(lines).queryByRole('button', { name: /^About this card/ })).toBeNull();
    await user.click(screen.getByRole('radio', { name: 'Waterfall' }));
    const waterfall = await screen.findByTestId('waterfall');
    expect(within(waterfall).queryByRole('columnheader')).toBeNull();
    const card = screen.getByTestId('reconciliation-summary');
    const closing = within(card).getByText('Does not close — check the product parts left out').closest('[data-tone]') as HTMLElement;
    expect(closing).toHaveAttribute('data-tone', 'danger');
    expect(within(card).getByTestId('statement-notices')).toHaveAccessibleName(/Waterfall totals are incomplete: product parts left out \(no target\)\./);
  });

  it('16 · Adjust… opens its dialog; Cancel puts the line back and leaves nothing unsaved (D13)', async () => {
    const user = userEvent.setup();
    server.reconciliation = () => json(draft({ candidates: [{ lossLineId: 'l1', autoKey: 'k1', sliceId: 's1', kind: 'availability', quantity: '4', basis: 'planning_rate', reasonCodeId: null, impactCodeId: null, causeEventId: 'e1', state: 'proposed', effectiveQuantity: '4', derivation: null }] }));
    open();
    const select = await screen.findByTestId('candidate-decision');
    await user.selectOptions(select, 'Adjust…');
    const dialog = await screen.findByTestId('decision-dialog');
    expect(screen.getByTestId('loss-line-editor')).toHaveAttribute('data-dirty', 'true');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByTestId('decision-dialog')).toBeNull());
    expect(screen.getByTestId('loss-line-editor')).toHaveAttribute('data-dirty', 'false');
    expect(screen.getByTestId('candidate-decision')).toHaveValue('');
  });

  it('16 · Add line opens its dialog; closing it cancels the entry and leaves nothing unsaved (D13)', async () => {
    const user = userEvent.setup();
    server.reconciliation = () => json(draft({ candidates: [{ lossLineId: 'l1', autoKey: 'k1', sliceId: 's1', kind: 'availability', quantity: '4', basis: 'planning_rate', reasonCodeId: null, impactCodeId: null, causeEventId: 'e1', state: 'proposed', effectiveQuantity: '4', derivation: null }] }));
    open();
    await user.click(await screen.findByTestId('add-manual-line'));
    expect(await screen.findByTestId('add-line-dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByTestId('add-line-dialog')).toBeNull());
    expect(screen.getByTestId('loss-line-editor')).toHaveAttribute('data-dirty', 'false');
  });

  it('17 · Actuals & quality: open Actuals card, its "!", state badges, product column', async () => {
    const adjustment = (id: string, sliceId: string) => ({ id, sliceId, kind: 'good', quantity: '-2.5', uom: 't', basis: 'measured', reason: 'Recount of silo 3', evidenceRef: 'WB-1029', authorId: 'leila', state: 'proposed' });
    reply('/products', { items: [{ id: 'prod1', name: 'HDPE 5502' }, { id: 'prod2', name: 'HDPE 7000' }], nextCursor: null });
    reply('/production-periods/p29', envelope({ ...DETAIL, adjustments: [adjustment('a1', 's1')] }));
    reply('/lot-dispositions', { items: [{ id: 'd1', lotCode: 'L-1029-04', productId: 'prod1', dispositionClass: 'downgrade', quantity: '1.2', uom: 't', productionStart: '2026-10-29T04:30:00.000Z', productionEnd: '2026-10-29T08:30:00.000Z', evidenceRef: 'LAB-77', authorId: 'leila', state: 'approved' }], nextCursor: null });
    const first = open(`${BASE}/actuals`);
    const heading = await screen.findByRole('heading', { name: 'Actuals' });
    expect(heading).toBeVisible();
    // owner P02: no help; on a declared period the card's "!" says the measured actuals are only the OT actual's fallback
    expect(screen.queryByRole('button', { name: 'About this card: Actuals' })).toBeNull();
    expect(await screen.findByTestId('actuals-notices')).toHaveAccessibleName(/^Declared period: the statement uses the OT actual/);
    expect(document.querySelector('details > summary')?.textContent ?? '').not.toMatch(/Actuals provenance/);
    expect(document.body.textContent).not.toMatch(/Corrections of the measured output/);
    const state = await screen.findByText('Waiting for approval');
    expect(state.closest('[data-tone]')).toHaveAttribute('data-tone', 'info');
    await screen.findByText('L-1029-04');
    expect(screen.getByText('29 Oct 08:00 → 12:00')).toBeInTheDocument();
    expect(screen.queryAllByRole('columnheader', { name: 'Product' })).toHaveLength(0);
    // the unit every row shares is said once, in the heading (UI review X8, X17)
    expect(screen.getByRole('columnheader', { name: 'Change (t)' }).querySelector('span.normal-case')).toHaveTextContent('(t)');
    expect(screen.getByRole('columnheader', { name: 'Quantity (t)' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: /^[−-]2\.5$/ })).toBeInTheDocument();
    first.unmount();
    reply('/production-periods/p29', envelope({ ...DETAIL, slices: [{ id: 's1', productId: 'prod1', quantityUom: 't', actuals: null }, { id: 's2', productId: 'prod2', quantityUom: 't', actuals: null }], adjustments: [adjustment('a1', 's1'), adjustment('a2', 's2')] }));
    open(`${BASE}/actuals`);
    await screen.findByText('HDPE 7000', { selector: 'td *, td' });
    expect(screen.getAllByRole('columnheader', { name: 'Product' })).toHaveLength(1);
  });

  it('17 · a computed period has no declared note; calculation findings read as words, not codes', async () => {
    server.reconciliation = () => json(recon({ lossBasis: 'computed' }));
    const actuals = { good: null, gross: null, uom: 't', method: 'counter_delta', coverageRatio: '0', qualityState: 'missing', substitution: null, qualityClasses: null, sourceSegments: [], exceptions: [{ code: 'no_data', severity: 'problem' }] };
    reply('/production-periods/p29', envelope({ ...DETAIL, lossBasis: 'computed', slices: [{ id: 's1', productId: 'prod1', quantityUom: 't', actuals }] }));
    open(`${BASE}/actuals`);
    const glyph = await screen.findByTestId('actuals-notices');
    expect(glyph).toHaveAccessibleName('Problem: No readings in the period');
    expect(glyph).toHaveClass('text-status-danger-fg');
    expect(document.body.textContent).not.toMatch(/no_data/);
  });

  it('18 · the header holds the role\'s actions; Close checks hold the gates with their actions (D3)', async () => {
    server.reconciliation = () => json(draft({ codingGate: { mode: 'warn', target: '0.95', stops: 1, coded: 1, investigationPending: 0, uncoded: 0, codedRatio: '1', codedSeconds: null, stoppedSeconds: null, passes: true, issues: [], verification: { verified: 1, unverified: 0, failureDetailed: 0, validated: 0, unvalidated: 0 } } }));
    const first = open(`${BASE}/review`);
    const coding = await screen.findByTestId('close-check-coding');
    expect(coding).toHaveAttribute('data-tone', 'success');
    expect(screen.getByTestId('close-check-calculated')).toHaveAttribute('data-tone', 'danger');
    expect(screen.queryByRole('heading', { name: 'Approval' })).toBeNull();
    const submit = screen.getByTestId('wf-submit');
    expect(submit).toBeDisabled();
    expect(document.getElementById(submit.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Not calculated yet: recompute first.');
    first.unmount();
    actAs('Manager', 'reza');
    server.reconciliation = () => json(recon({ publishedRevision: null }, { lifecycle: 'in_review', revision: 1, submittedBy: 'reza' }));
    reply('/production-days/u1/2026-10-29', { ...DAY, state: 'ready', periods: [{ ...(DAY.periods as Json[])[0], submittedBy: 'reza' }] });
    reply('/production-periods/p29/sla', { ...SLA, sla: { ...(SLA.sla as Json), stage: 'review', overdue: true } });
    open();
    const reject = await screen.findByTestId('wf-reject');
    expect(reject).toBeDisabled();
    expect(reject).toHaveAccessibleDescription(/You submitted this revision/);
    expect(screen.getByTestId('approve-gate')).toHaveTextContent(/You submitted this revision/);
    expect(await screen.findByTestId('close-check-duties')).toHaveAttribute('data-tone', 'danger');
    expect(await screen.findByTestId('close-check-deadline')).toHaveTextContent('Overdue');
    // D10: a whole-day period certifies its day from the header
    const certify = await screen.findByTestId('day-certify');
    expect(certify).toBeDisabled();
    expect(certify).toHaveAccessibleDescription('You submitted a period of this day: another manager certifies it.');
  });

  it('19 · Loss value and History: one provisional marker, no export card on History', async () => {
    server.reconciliation = () => json(draft({ statement: { ...(recon().statement as Json), revisionState: 'provisional' } }));
    reply('/reports/loss-value', envelope({ metric: 'contribution_margin', view: 'contribution_margin', label: 'Contribution margin', defaultView: true, valuationStatus: 'provisional', approvedPeriods: 0, periods: 1, ledger: 'plan', groupBy: 'kind', basis: 'x', groups: [], total: { key: 'total', label: 'Total', currencies: [{ currency: 'USD', amount: '5120', status: 'valued', reasons: [] }], unvalued: [] }, calculationRunIds: [] }));
    const first = open(`${BASE}/value`);
    const value = await screen.findByTestId('valuation-tiles');
    await waitFor(() => expect(within(value).getByTestId('value-tile')).toHaveTextContent('5,120'));
    expect(within(value).getAllByTestId('provisional-mark')).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/Provisional: includes a revision/);
    expect(within(screen.getByTestId('value-tile')).queryByText('USD', { exact: true })).toBeNull();
    first.unmount();
    reply('/production-periods/p29/change-proposals', { items: [{ id: 'cp-1', periodId: 'p29', unitId: 'u1', approvedRevisionId: 'rev2', trigger: 'actuals_changed', state: 'open', inputHash: null, before: {}, after: null, affectedReports: [], detail: {}, resolvedBy: null, resolvedAt: null, resolutionReason: null, createdRevisionId: null, manual: null, createdAt: '2026-11-02T05:42:00.000Z', updatedAt: '2026-11-02T05:42:00.000Z', rowVersion: 1 }], nextCursor: null });
    open(`${BASE}/history`);
    const proposal = await screen.findByTestId('change-proposal');
    // owner P02 D5: the export moved to the header's More menu, so History has no export card
    expect(screen.queryByTestId('export-start')).toBeNull();
    expect(within(proposal).getByText('Open').closest('[data-tone]')).toHaveAttribute('data-tone', 'info');
  });
});

describe('page 10 UI review — the header selects and tabs follow the tab (10.7, 10.14; owner P02 D9)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('10.7 · the header holds only the selects that change the tab', async () => {
    server.reconciliation = () => json(recon({ lossBasis: 'computed' }));
    for (const [path, view, ledger] of [['', true, true], ['/actuals', false, false], ['/history', true, false]] as const) {
      const page = open(`${BASE}${path}`);
      await screen.findByTestId('period-labels');
      expect(Boolean(document.querySelector('#periodView')), `${path} revision`).toBe(view);
      expect(Boolean(document.querySelector('#periodLedger')), `${path} ledger`).toBe(ledger);
      page.unmount();
    }
  });

  it('10.7 · the choice stays in the address across Actuals & quality: the tabs keep it', async () => {
    open(`${BASE}/actuals?view=approved&ledger=plan`);
    await screen.findByTestId('period-labels');
    const tabs = within(screen.getByRole('navigation', { name: 'Period sections' })).getAllByRole('link');
    for (const tab of tabs) expect(tab.getAttribute('href')).toMatch(/\?view=approved&ledger=plan$/);
  });

  it('10.14 · the operator’s one section is a heading, not a tab row; others keep the tabs', async () => {
    actAs('operator', 'omid');
    const first = open(`${BASE}/actuals`);
    await screen.findByTestId('period-labels');
    expect(document.querySelector('nav[aria-label="Period sections"]')).toBeNull();
    const heading = screen.getByTestId('period-section-heading');
    expect(heading.tagName).toBe('H2');
    expect(heading).toHaveTextContent('Actuals & quality');
    expect(heading).not.toHaveClass('sr-only');
    expect(document.querySelector('#periodView, #periodLedger')).toBeNull();
    expect(screen.queryByTestId('valuation-tiles')).toBeNull();
    first.unmount();
    actAs('production_accountant', 'sara');
    open(`${BASE}/actuals`);
    await screen.findByTestId('period-labels');
    expect(screen.getByRole('navigation', { name: 'Period sections' })).toBeInTheDocument();
    expect(screen.getByTestId('period-section-heading')).toHaveClass('sr-only');
  });
});
