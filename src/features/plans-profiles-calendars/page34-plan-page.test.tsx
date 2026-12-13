import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { narrow, openPlanPage, plan, SLICE, stubPlanWorld, V1, version } from './page34-test-kit';

const mode = vi.hoisted(() => ({ current: { isDeclared: false, targetSource: 'plan' } }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => mode.current }));

const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('section') as HTMLElement;
const DEMO_V1 = version({ id: 'd1', planId: 'p1', version: 1, approvalState: 'superseded', approvedBy: 'reza', headerTarget: '11132', changeReason: 'Monthly plan agreed in the S&OP meeting', slices: [{ ...SLICE, id: 'ds1', productId: 'prod-a' }] as never });
const DEMO_V2 = version({ id: 'd2', planId: 'p1', version: 2, headerTarget: '11299', supersedesVersionId: 'd1', changeReason: 'Revision reviewed', selfDecided: true, createdAt: '2026-11-11T05:00:00.000Z' });

describe('page 34 — Plan page (approved version)', () => {
  beforeEach(() => {
    actAs('SuperAdmin', 'admin');
    mode.current = { isDeclared: false, targetSource: 'plan' };
    stubPlanWorld({ plan: plan(V1), versions: [V1] });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the parent link "Plans", the title "Plan", no breadcrumb; the tab title starts with the plan name', async () => {
    openPlanPage('/planning/plans/p1?back=%2Fplanning%3Fstate%3Dapproved');
    await screen.findByTestId('plan-summary', undefined, { timeout: 15000 });
    const header = screen.getByRole('banner');
    expect(within(header).getByTestId('page-parent')).toHaveTextContent('Plans');
    expect(within(header).getByTestId('page-parent').getAttribute('href')).toBe('/planning?state=approved');
    expect(within(header).getByRole('heading', { level: 1, name: 'Plan' })).toBeTruthy();
    expect(screen.queryByText('Daily operations')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(document.title.startsWith('Extruder1 HD5502 — 17 Oct 2026')).toBe(true);
  });

  it('header actions: "Period accounting" and "All plans" beside the title, secondary buttons without arrows', async () => {
    openPlanPage('/planning/plans/p1?back=%2Fplanning%3Fstate%3Dapproved');
    await screen.findByTestId('plan-summary');
    const header = screen.getByRole('banner');
    const periods = within(header).getByRole('link', { name: 'Period accounting' });
    expect(periods.getAttribute('href')).toBe('/period-accounting?plan=p1');
    expect(periods.getAttribute('data-testid')).toBe('plan-open-periods');
    expect(periods.querySelector('[data-exit-glyph]')).toBeNull();
    expect(periods).toHaveClass('bg-surface-raised');
    const list = within(header).getByRole('link', { name: 'All plans' });
    expect(list.getAttribute('href')).toBe('/planning?state=approved');
    expect(list).toHaveClass('bg-surface-raised');
  });

  it('filter row: plan, unit, the version select naming its state; no ‹ › steppers and no card; the state badge only in the card (34.1)', async () => {
    openPlanPage();
    await screen.findByTestId('plan-summary');
    const band = screen.getByRole('group', { name: 'Plan' });
    expect(band.className).not.toMatch(/bg-card/);
    await waitFor(() => expect(within(band).getByRole('combobox', { name: 'Plan' })).toHaveAttribute('placeholder', 'Extruder1 HD5502 — 17 Oct 2026'));
    expect(within(band).queryByRole('button', { name: 'Newer plan' })).toBeNull();
    expect(within(band).queryByRole('button', { name: 'Older plan' })).toBeNull();
    expect(within(band).getByText('HDPE Extruder 1')).toBeTruthy();
    const select = within(band).getByRole('combobox', { name: 'Version' }) as HTMLSelectElement;
    await waitFor(() => expect(select.selectedOptions[0]?.textContent).toBe('Version 1 · Approved (in force)'));
    expect(select.className).not.toMatch(/sm:w-/);
    // each fact once: the select says "Approved (in force)" (34.13), the Version card's head carries the badge with its glyph
    expect(within(band).queryByTestId('version-state')).toBeNull();
    expect(within(card('Version 1')).getAllByTestId('version-state')[0].textContent).toMatch(/Approved/);
    expect(within(band).queryByRole('link')).toBeNull();
  });

  it('band without back: "All plans" opens the list; below 640 px one summary button that never breaks "Version" from its number (34.2)', async () => {
    narrow();
    openPlanPage();
    const summary = await screen.findByRole('button', { name: /Extruder1 HD5502 — 17 Oct 2026 · Version\s1/ });
    expect(summary.textContent).toContain('Extruder1 HD5502 — 17 Oct 2026 · Version\u00a01');
    expect(summary.textContent).not.toContain('Version 1');
  });

  it('version card: badge, head line, facts in the short form; no "?" on any card (owner 13 Dec 2026)', async () => {
    openPlanPage();
    await screen.findByTestId('plan-summary');
    const version = card('Version 1');
    expect(within(version).getAllByTestId('version-state')[0].textContent).toMatch(/Approved/);
    await waitFor(() => expect(within(version).getByTestId('version-head-line').textContent).toBe('Drafted by Leila · 16 Oct 09:12 · Baseline (accounting baseline)'));
    const facts = within(version).getByTestId('plan-facts');
    for (const fact of ['Quantity-based', 'Proportional to scheduled planning capacity', '17 Oct 06:00 – 18 Oct 06:00', 'Generated 18 Oct 15:40']) expect(facts.textContent).toContain(fact);
    await waitFor(() => expect(within(version).getByTestId('plan-header-target').textContent).toBe('672 t'));
    expect(document.body.textContent).not.toMatch(/\(\+03:30/);
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('products: "Products" with five columns, "Plan target" for a shared target, no "slice" anywhere', async () => {
    openPlanPage();
    await screen.findByTestId('plan-summary');
    const table = within(screen.getByTestId('plan-slices')).getByRole('table', { name: 'Products' });
    expect(within(table).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['#', 'Product', 'Campaign', 'Weight', 'Product target']);
    expect(within(table).getByText('Plan target')).toBeTruthy();
    expect(within(table).getByText('Not used')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/slice/i);
  });

  it('frozen actions: a writer gets "Create new version" in the card head, a reader nothing', async () => {
    actAs('production_engineer', 'leila');
    const first = openPlanPage();
    await screen.findByTestId('plan-summary');
    const head = within(card('Version 1')).getAllByTestId('section-head')[0];
    const create = within(within(head).getByTestId('frozen-version')).getByTestId('plan-new-version');
    expect(create.getAttribute('href')).toBe('/planning/plans/p1/versions/new?back=%2Fplanning%2Fplans%2Fp1%3Fversion%3D1');
    expect(screen.queryByText(/This version is approved/)).toBeNull();
    expect(screen.queryByTestId('open-version-actions')).toBeNull();
    first.unmount();
    actAs('production_accountant', 'sara');
    openPlanPage();
    await screen.findByTestId('plan-summary');
    expect(screen.queryByTestId('frozen-version')).toBeNull();
    expect(screen.queryByTestId('plan-new-version')).toBeNull();
  });

  it('history: absence words, the short approval line, "Shown" and the highlighted anchor', async () => {
    openPlanPage('/planning/plans/p1#plan-version-1');
    await screen.findByTestId('plan-summary');
    const history = card('Version history');
    const row = await within(history).findByTestId('history-row');
    const tr = row.closest('tr') as HTMLElement;
    await waitFor(() => expect(tr.textContent).toContain('18 Oct 16:00 · Reza'));
    expect(tr.textContent).toContain('None');
    expect(tr.textContent).toContain('Not stated');
    expect(tr.textContent).toContain('Shown');
    // 34.14: basis and distribution are the same on every listed version, so Content names only the plan target
    expect(within(tr).getByTestId('history-content').textContent).toBe('plan target 672');
    expect(within(history).queryByRole('columnheader', { name: 'Approval reason' })).toBeNull();
    await waitFor(() => expect(document.getElementById('plan-version-1')?.dataset.highlighted).toBe('true'));
  });

  it('declared note only on a declared unit whose target comes from the OT system', async () => {
    mode.current = { isDeclared: true, targetSource: 'declared' };
    const first = openPlanPage();
    const note = await screen.findByTestId('declared-target-note');
    // the "!" after the title, its one line on hover (owner P01 D4)
    expect(note).toHaveAccessibleName('Declared unit: period accounting takes the planned figure the OT system declares, not this plan’s target.');
    expect(within(screen.getByRole('banner')).getByTestId('declared-target-note')).toBe(note);
    first.unmount();
    mode.current = { isDeclared: true, targetSource: 'plan' };
    openPlanPage();
    await screen.findByTestId('plan-summary');
    expect(screen.queryByTestId('declared-target-note')).toBeNull();
  });

  it('errors: a failed plan keeps the filter row and offers Retry; a 404 says the plan is not in this plant', async () => {
    stubPlanWorld({ plan: plan(V1), versions: [V1], planStatus: 500 });
    const first = openPlanPage();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Plan' })).toBeTruthy();
    first.unmount();
    stubPlanWorld({ plan: plan(V1), versions: [V1], planStatus: 404 });
    openPlanPage();
    expect(await screen.findByText('This plan is not in this plant.')).toBeTruthy();
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'All plans' })).toBeTruthy();
  });
});

describe('page 34 — earlier version read-only (Ask 34.3)', () => {
  beforeEach(() => {
    actAs('production_engineer', 'leila');
    mode.current = { isDeclared: false, targetSource: 'plan' };
    stubPlanWorld({ plan: plan(DEMO_V2, { name: 'unit200 – November 2026' }), versions: [DEMO_V1, DEMO_V2] });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('opens version 1 with its own facts, a note, no actions and no open-version cards', async () => {
    openPlanPage('/planning/plans/p1?version=1');
    await screen.findByTestId('plan-summary', undefined, { timeout: 15000 });
    const version = card('Version 1');
    expect(within(version).getAllByTestId('version-state')[0].textContent).toMatch(/Superseded/);
    expect(within(version).getByTestId('earlier-version-note').textContent).toBe('Version 1 is superseded: version 2 is in force.');
    await waitFor(() => expect(within(version).getByTestId('plan-header-target').textContent).toBe('11,132 t'));
    expect(within(version).queryByTestId('frozen-version')).toBeNull();
    expect(screen.queryByTestId('open-version-actions')).toBeNull();
    expect(screen.queryByTestId('approval-card')).toBeNull();
    const history = card('Version history');
    await waitFor(() => expect(within(history).getAllByTestId('history-row')).toHaveLength(2));
    expect(within(history).getByRole('link', { name: 'Open version 2' }).getAttribute('href')).toBe('/planning/plans/p1?version=2');
    expect(within(history).getByRole('columnheader', { name: 'Open' })).toBeTruthy();
    expect(within(history).getByText('Self-approved (SuperAdmin)')).toBeTruthy();
  });

  it('history content: only the plan target while every version shares basis and distribution; the full content once one differs (34.14)', async () => {
    const first = openPlanPage('/planning/plans/p1');
    const history = await screen.findByTestId('version-history', undefined, { timeout: 15000 });
    await waitFor(() => expect(within(history).getAllByTestId('history-content').map((cell) => cell.textContent)).toEqual(['plan target 11,299', 'plan target 11,132']));
    first.unmount();
    vi.unstubAllGlobals();
    const timed = version({ ...DEMO_V1, basis: 'time', distribution: 'equal' });
    stubPlanWorld({ plan: plan(DEMO_V2, { name: 'unit200 – November 2026' }), versions: [timed, DEMO_V2] });
    openPlanPage('/planning/plans/p1');
    const mixed = await screen.findByTestId('version-history', undefined, { timeout: 15000 });
    await waitFor(() => expect(within(mixed).getAllByTestId('history-content').map((cell) => cell.textContent)).toEqual([
      'Quantity-based · Proportional to scheduled planning capacity · plan target 11,299',
      'Time-based · Equal per eligible shift · plan target 11,132',
    ]));
  });

  it('the version select lists every version newest first and writes ?version', async () => {
    openPlanPage('/planning/plans/p1');
    await screen.findByTestId('plan-summary');
    const select = screen.getByRole('combobox', { name: 'Version' }) as HTMLSelectElement;
    await waitFor(() => expect([...select.options].map((o) => o.textContent)).toEqual(['Version 2 · Approved (in force)', 'Version 1 · Superseded']));
    fireEvent.change(select, { target: { value: '1' } });
    await waitFor(() => expect(screen.getByTestId('address').textContent).toContain('version=1'));
  });
});
