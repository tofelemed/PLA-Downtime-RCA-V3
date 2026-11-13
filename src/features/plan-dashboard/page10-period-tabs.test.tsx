import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { actAs } from '@/test/acting-user';
import { periodStopsHref } from './coding/period-stops-href';
import { DAY, DETAIL, envelope, installPage10Server, json, P29, recon, renderPage10, SLA, slice, summaryOf, WATERFALL, type Json, type Page10Server } from './page10-test-kit';
import { viewport } from './page9-test-kit';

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

describe('page 10 — Production period: tabs', () => {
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
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Checks', 'Stops cross-check', 'Raw calculation', 'Ledger', 'When figures are missing', 'Data basis']);
    for (const text of ['Include drafts', 'Approved only', 'selected units']) expect(dialog).not.toHaveTextContent(text);
    const basis = within(dialog).getByRole('heading', { name: 'Data basis' }).parentElement as HTMLElement;
    await waitFor(() => expect(basis).toHaveTextContent('29 Oct 10:33'));
    for (const text of ['revision 2', '10 Nov 14:11']) expect(basis).toHaveTextContent(text);
    expect(dialog.textContent).not.toMatch(/engine/i);
  });

  it('14 · checks line: tolerance, residual word of the grid, flags', async () => {
    // UI review 10.1: the residual state is the period summary's (the grid's field), not a slice flag
    server.reconciliation = () => json(recon({ slices: [slice(['capacity_not_applicable'])] }));
    server.summary = () => [summaryOf(P29, 'balanced')];
    const first = open();
    await ready();
    const checks = screen.getByTestId('slice-checks');
    expect(within(checks).getByText('Tolerance: none')).toBeInTheDocument();
    expect(within(checks).getByText('Checks').compareDocumentPosition(within(checks).getByText('Tolerance: none')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const state = await screen.findByTestId('residual-state');
    expect(state).toHaveTextContent('Balanced');
    expect(state).toHaveAttribute('data-tone', 'success');
    expect(state.querySelector('svg')).not.toBeNull();
    expect(screen.getByTestId('slice-flags')).not.toHaveTextContent(/Balanced/);
    first.unmount();
    server.reconciliation = () => json(recon({ slices: [slice(['unaccounted', 'declared_identity_mismatch'])] }));
    server.summary = () => [summaryOf(P29, 'unaccounted')];
    open();
    await ready();
    expect(await screen.findByTestId('residual-state')).toHaveTextContent('Unaccounted');
    expect(screen.getByTestId('residual-state')).toHaveAttribute('data-tone', 'danger');
    expect(screen.queryByTestId('slice-flags')).toBeNull();
    const review = within(screen.getByTestId('slice-review-flags')).getByText('Planned − actual ≠ shortfall (review)').closest('[data-tone]') as HTMLElement;
    expect(review).toHaveAttribute('data-tone', 'warning');
    expect(review.querySelector('svg')).not.toBeNull();
  });

  it('15 · the stops cross-check opens the period\'s stops', async () => {
    open();
    await ready();
    const link = screen.getByTestId('stops-cross-check');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', periodStopsHref({ unitId: 'u1', utcStart: P29.utcStart as string, utcEnd: P29.utcEnd as string }, 'all'));
    expect(link).toHaveTextContent('Stops cross-check: 41.53 t recorded in stops');
  });

  it('16 · loss lines, waterfall: badges, reasons, unit in headings', async () => {
    const user = userEvent.setup();
    server.reconciliation = () => json(draft({ candidates: [{ lossLineId: 'l1', autoKey: 'k1', sliceId: 's1', kind: 'availability', quantity: '4', basis: 'planning_rate', reasonCodeId: null, impactCodeId: null, causeEventId: 'e1', state: 'proposed', effectiveQuantity: '4', derivation: null }], statement: recon().statement }));
    server.replies['/reports/waterfall'] = () => json({ ...WATERFALL, closes: false, excluded: [{ periodId: 'p29', sliceId: 's2', reason: 'no_target' }] });
    open();
    await ready();
    const notCoded = await screen.findByTestId('line-not-coded');
    expect(notCoded).toHaveAttribute('data-tone', 'warning');
    expect(notCoded.querySelector('svg')).not.toBeNull();
    const save = screen.getByTestId('save-lines');
    expect(save).toBeDisabled();
    expect(document.getElementById(save.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Not calculated yet: recompute first.');
    const waterfall = await screen.findByTestId('waterfall');
    const change = await within(waterfall).findByRole('columnheader', { name: 'Change (t)' });
    expect(waterfall).not.toHaveTextContent('Unit:');
    expect(change.querySelector('span.normal-case')).toHaveTextContent('(t)');
    expect(within(waterfall).getByRole('columnheader', { name: 'Running total (t)' })).toBeInTheDocument();
    // UI review 10.17 (X8): one minus sign in the bar table; a gap between the two numeric heads
    expect(within(waterfall).getAllByRole('cell').some((cell) => cell.textContent === '−32.00')).toBe(true);
    expect(within(waterfall).getAllByRole('cell').some((cell) => cell.textContent?.includes('-'))).toBe(false);
    expect(change).toHaveClass('ps-4');
    expect(within(waterfall).getByRole('columnheader', { name: 'Running total (t)' })).toHaveClass('ps-4');
    const closing = within(waterfall).getByText('Does not close — check the product parts left out').closest('[data-tone]') as HTMLElement;
    expect(closing).toHaveAttribute('data-tone', 'danger');
    expect(closing.querySelector('svg')).not.toBeNull();
    expect(within(waterfall).getByTestId('waterfall-excluded')).toHaveTextContent('Totals are incomplete: product parts of the period left out: no target.');
    await user.click(screen.getByRole('button', { name: 'About this card: Loss lines (plan ledger)' }));
    expect(screen.getByRole('dialog', { name: 'About loss lines (plan ledger)' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(within(waterfall).getByRole('button', { name: 'About this card: Waterfall · plan ledger' }));
    expect(screen.getByRole('dialog', { name: 'About the waterfall' })).toBeInTheDocument();
  });

  it('17 · Actuals & quality: open Actuals card, help, state badges, product column', async () => {
    const adjustment = (id: string, sliceId: string) => ({ id, sliceId, kind: 'good', quantity: '-2.5', uom: 't', basis: 'measured', reason: 'Recount of silo 3', evidenceRef: 'WB-1029', authorId: 'leila', state: 'proposed' });
    reply('/products', { items: [{ id: 'prod1', name: 'HDPE 5502' }, { id: 'prod2', name: 'HDPE 7000' }], nextCursor: null });
    reply('/production-periods/p29', envelope({ ...DETAIL, adjustments: [adjustment('a1', 's1')] }));
    reply('/lot-dispositions', { items: [{ id: 'd1', lotCode: 'L-1029-04', productId: 'prod1', dispositionClass: 'downgrade', quantity: '1.2', uom: 't', productionStart: '2026-10-29T04:30:00.000Z', productionEnd: '2026-10-29T08:30:00.000Z', evidenceRef: 'LAB-77', authorId: 'leila', state: 'approved' }], nextCursor: null });
    const first = open(`${BASE}/actuals`);
    const heading = await screen.findByRole('heading', { name: 'Actuals' });
    expect(heading).toBeVisible();
    expect(screen.getByRole('button', { name: 'About this card: Actuals' })).toBeInTheDocument();
    // page 10 check: on a declared period the measured actuals are only the fallback of the OT actual
    expect(screen.getByTestId('actuals-declared-note')).toHaveTextContent('Declared period: the accounting uses the actual production the OT system declared.');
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
    expect(screen.getByRole('cell', { name: /^[−-]2\.50$/ })).toBeInTheDocument();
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
    const problem = await screen.findByText(/^Problem:/);
    expect(problem).toHaveTextContent('Problem: No readings in the period');
    expect(document.body.textContent).not.toMatch(/no_data/);
    expect(screen.queryByTestId('actuals-declared-note')).toBeNull();
  });

  it('18 · Review & close: titled cards and disabled reasons', async () => {
    server.reconciliation = () => json(draft({ codingGate: { mode: 'warn', target: '0.95', stops: 1, coded: 1, investigationPending: 0, uncoded: 0, codedRatio: '1', codedSeconds: null, stoppedSeconds: null, passes: true, issues: [], verification: { verified: 1, unverified: 0, failureDetailed: 0, validated: 0, unvalidated: 0 } } }));
    const first = open(`${BASE}/review`);
    for (const name of ['Approval', 'Production loss coding', 'Production day 29 Oct']) expect(await screen.findByRole('heading', { name })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Deadlines' })).toBeNull();
    const submit = screen.getByTestId('wf-submit');
    expect(submit).toBeDisabled();
    expect(document.getElementById(submit.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Not calculated yet: recompute first.');
    const verdict = screen.getByTestId('coding-gate-verdict');
    expect(verdict).toHaveTextContent(/^Complete$/);
    expect(verdict).toHaveAttribute('data-tone', 'success');
    expect(verdict.querySelector('svg')).not.toBeNull();
    expect(document.body.textContent).not.toMatch(/Submitting checks codes/);
    first.unmount();
    actAs('Manager', 'reza');
    server.reconciliation = () => json(recon({ publishedRevision: null }, { lifecycle: 'in_review', revision: 1, submittedBy: 'reza' }));
    reply('/production-days/u1/2026-10-29', { ...DAY, state: 'ready', periods: [{ ...(DAY.periods as Json[])[0], submittedBy: 'reza' }] });
    reply('/production-periods/p29/sla', { ...SLA, sla: { ...(SLA.sla as Json), stage: 'approval' } });
    open(`${BASE}/review`);
    const reject = await screen.findByTestId('wf-reject');
    expect(reject).toHaveAttribute('aria-describedby', 'approve-gate');
    expect(screen.getByTestId('approve-gate')).toHaveTextContent(/You submitted this revision/);
    expect(await screen.findByRole('heading', { name: 'Deadlines' })).toBeInTheDocument();
    const certify = await screen.findByTestId('day-certify');
    expect(certify).toBeDisabled();
    expect(certify).toHaveAccessibleDescription('You submitted a shift of this day; another manager certifies it.');
  });

  it('19 · Value and History: one provisional marker, export says why', async () => {
    server.reconciliation = () => json(draft({ statement: recon().statement }));
    reply('/reports/loss-value', envelope({ metric: 'contribution_margin', view: 'contribution_margin', label: 'Contribution margin', defaultView: true, valuationStatus: 'provisional', approvedPeriods: 0, periods: 1, ledger: 'plan', groupBy: 'kind', basis: 'x', groups: [], total: { key: 'total', label: 'Total', currencies: [{ currency: 'USD', amount: '5120', nativeAmount: '5120', status: 'valued', reasons: [] }], unvalued: [] }, calculationRunIds: [] }));
    const first = open(`${BASE}/value`);
    const status = await screen.findByTestId('valuation-status');
    expect(status).toHaveTextContent('Provisional value');
    expect(status).toHaveAttribute('data-tone', 'warning');
    expect(document.body.textContent).not.toMatch(/Provisional: includes a revision/);
    expect(within(screen.getByTestId('value-tile')).queryByText('USD', { exact: true })).toBeNull();
    first.unmount();
    reply('/production-periods/p29/change-proposals', { items: [{ id: 'cp-1', periodId: 'p29', unitId: 'u1', approvedRevisionId: 'rev2', trigger: 'actuals_changed', state: 'open', inputHash: null, before: {}, after: null, affectedReports: [], detail: {}, resolvedBy: null, resolvedAt: null, resolutionReason: null, createdRevisionId: null, manual: null, createdAt: '2026-11-02T05:42:00.000Z', updatedAt: '2026-11-02T05:42:00.000Z', rowVersion: 1 }], nextCursor: null });
    open(`${BASE}/history`);
    const exportStart = await screen.findByTestId('export-start');
    expect(exportStart).toBeDisabled();
    expect(document.getElementById(exportStart.getAttribute('aria-describedby') ?? '')).toHaveTextContent(/^Exports carry approved figures only: no revision is approved yet\.$/);
    expect(screen.getByTestId('export-start-pdf')).toBeDisabled();
    const proposal = await screen.findByTestId('change-proposal');
    expect(within(proposal).getByText('Open').closest('[data-tone]')).toHaveAttribute('data-tone', 'info');
  });
});

describe('page 10 UI review — the band and tabs follow the section (10.7, 10.14)', () => {
  beforeEach(() => {
    server = installPage10Server();
  });
  afterEach(() => vi.unstubAllGlobals());

  const band = () => screen.getByRole('group', { name: 'Period' });

  it('10.7 · line 2 holds only the selects that change the tab', async () => {
    for (const [path, view, ledger] of [['', true, true], ['/actuals', false, false], ['/review', true, false], ['/value', true, true], ['/history', true, false]] as const) {
      const page = open(`${BASE}${path}`);
      await screen.findByTestId('period-foot-strip');
      expect(Boolean(band().querySelector('#periodView')), `${path} revision`).toBe(view);
      expect(Boolean(band().querySelector('#periodLedger')), `${path} ledger`).toBe(ledger);
      if (!view) expect(within(band()).queryByRole('group', { name: /Revision/ })).toBeNull();
      page.unmount();
    }
  });

  it('10.7 · on a phone the folded button names only the selects shown; Actuals & quality has none', async () => {
    viewport(390);
    const first = open(`${BASE}/review?ledger=plan`);
    await screen.findByTestId('period-foot-strip');
    expect(within(band()).getByRole('button', { name: 'Revision: Current revision' })).toBeInTheDocument();
    first.unmount();
    open(`${BASE}/actuals`);
    await screen.findByTestId('period-foot-strip');
    expect(within(band()).queryByRole('button', { name: /^Revision/ })).toBeNull();
  });

  it('10.7 · the choice stays in the address across Actuals & quality: tabs and Next keep it', async () => {
    open(`${BASE}/actuals?view=approved&ledger=plan`);
    const strip = await screen.findByTestId('period-foot-strip');
    expect(within(strip).getByRole('link', { name: 'Next: Review & close →' })).toHaveAttribute('href', `${BASE}/review?view=approved&ledger=plan`);
    const tabs = within(screen.getByRole('navigation', { name: 'Period sections' })).getAllByRole('link');
    for (const tab of tabs) expect(tab.getAttribute('href')).toMatch(/\?view=approved&ledger=plan$/);
  });

  it('10.14 · the operator’s one section is a heading, not a tab row; others keep the tabs', async () => {
    actAs('operator', 'omid');
    const first = open(`${BASE}/actuals`);
    await screen.findByTestId('period-foot-strip');
    expect(document.querySelector('nav[aria-label="Period sections"]')).toBeNull();
    const heading = screen.getByTestId('period-section-heading');
    expect(heading.tagName).toBe('H2');
    expect(heading).toHaveTextContent('Actuals & quality');
    expect(heading).not.toHaveClass('sr-only');
    expect(band().querySelector('select')).toBeNull();
    first.unmount();
    actAs('production_accountant', 'sara');
    open(`${BASE}/actuals`);
    await screen.findByTestId('period-foot-strip');
    expect(screen.getByRole('navigation', { name: 'Period sections' })).toBeInTheDocument();
    expect(screen.getByTestId('period-section-heading')).toHaveClass('sr-only');
  });
});
