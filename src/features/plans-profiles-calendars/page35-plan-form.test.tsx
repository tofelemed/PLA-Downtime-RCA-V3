import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, type V2Call } from '@/test/v2-fetch';
import { Page34Probe } from './page34-probe';
import { plan, stubPlanWorld, V1, version } from './page34-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));

const { NewPlanPage, NewPlanVersionPage, EditPlanVersionPage } = await import('./plans/plan-form-page');

const V1_REASON = version({ changeReason: 'Monthly plan' });
const DRAFT2 = version({ id: 'v2', version: 2, approvalState: 'draft', approvedBy: null, approvedAt: null, changeReason: 'Planning rate revised', createdAt: '2026-10-20T05:00:00.000Z' });
const SUBMITTED2 = version({ ...DRAFT2, approvalState: 'submitted' });
const DRAFT1 = version({ approvalState: 'draft', approvedBy: null, approvedAt: null, periodsGeneratedAt: null, changeReason: null });

function open(entry: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/planning/plans/new" element={<NewPlanPage />} />
          <Route path="/planning/plans/:planId/versions/new" element={<NewPlanVersionPage />} />
          <Route path="/planning/plans/:planId/versions/:version/edit" element={<EditPlanVersionPage />} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
        <Page34Probe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const legends = (root: HTMLElement) => [...root.querySelectorAll(':scope fieldset > legend')].map((l) => l.textContent).filter((t) => !/^(Window start|Window end|Campaign|Shift start|Product \d)/.test(t ?? ''));

describe('page 35 — plan form', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('production_engineer', 'leila');
    calls = stubPlanWorld({ plan: plan(V1_REASON), versions: [V1_REASON] });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: eyebrow and the three titles; no breadcrumb and no description', async () => {
    const first = open('/planning/plans/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'New plan' }, { timeout: 15000 })).toBeTruthy();
    expect(within(screen.getByRole('banner')).getByText('Daily operations')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByText(/Saved as draft version 1/)).toBeNull();
    first.unmount();
    open('/planning/plans/p1/versions/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'New version' })).toBeTruthy();
  });

  it('band: none on a new plan; a read-only band naming the plan on a new version', async () => {
    const first = open('/planning/plans/new');
    await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    expect(screen.queryByTestId('plan-form-band')).toBeNull();
    first.unmount();
    open('/planning/plans/p1/versions/new');
    const band = await screen.findByTestId('plan-form-band');
    expect(band.getAttribute('aria-label')).toBe('Plan');
    expect(within(band).getByRole('textbox', { name: 'Plan' }).textContent).toBe('Extruder1 HD5502 — 17 Oct 2026');
    await waitFor(() => expect(band.textContent).toContain('HDPE Extruder 1'));
    expect(band.textContent).toContain('From version 1');
    expect(within(band).getByTestId('version-state').textContent).toMatch(/Approved/);
    await waitFor(() => expect(band.textContent).toContain('Baseline (accounting baseline)'));
    expect(within(band).queryByRole('link')).toBeNull();
    const form = await screen.findByTestId('plan-form');
    expect(within(form).queryByRole('textbox', { name: /^Name/ })).toBeNull();
    expect(within(form).queryByRole('combobox', { name: /^Scenario/ })).toBeNull();
  });

  it('card and parts: "Details" with its help, the parts in order, 40 px selects, no code words', async () => {
    open('/planning/plans/new');
    const form = await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    expect(within(form).getByRole('heading', { level: 2, name: 'Details' })).toBeTruthy();
    expect(legends(form)).toEqual(['Start from an existing plan', 'Plan', 'Window', 'Targets', 'Products']);
    // 35.3: "Change reason" once, as the field label (with its marker and hint); its part keeps the rule, not the title
    expect(within(form).getByLabelText(/^Change reason/)).toBeTruthy();
    expect(within(form).getAllByText(/^Change reason/)).toHaveLength(1);
    expect(within(form).getByTestId('plan-change-reason')).toHaveClass('border-t');
    for (const select of form.querySelectorAll('select')) expect(select.className).toMatch(/\bh-10\b/);
    expect(within(form).getByText('The window ends just before this time.')).toBeTruthy();
    expect(within(form).getByLabelText(/^Plan target/)).toBeTruthy();
    expect(within(form).getByLabelText(/^Product target/)).toBeTruthy();
    expect(within(form).getByLabelText(/^Weight/)).toBeTruthy();
    fireEvent.change(within(form).getByLabelText(/^Basis/), { target: { value: 'manual' } });
    expect(form.textContent).not.toMatch(/slice|header target|server/i);
    fireEvent.click(within(form).getByRole('button', { name: 'About this card: Details' }));
    const dialog = await screen.findByRole('dialog', { name: 'About plans and versions' });
    expect(dialog.textContent).toContain('saving a draft clears its generated periods');
    expect(dialog.textContent).toContain('cannot approve it');
  });

  it('products: a remove that says why with one product; "Add product" adds a second', async () => {
    open('/planning/plans/new');
    const products = await screen.findByTestId('slices', undefined, { timeout: 15000 });
    const group = within(products).getByRole('group', { name: 'Product 1' });
    const remove = within(products).getByRole('button', { name: 'Remove product 1' });
    const why = within(products).getByText('A plan needs at least one product.');
    expect(remove).toBeDisabled();
    // 35.2: one order in the form, the button then its reason (as in "Start from an existing plan"); on a phone the
    // reason wraps under the button, kept clear of the legend by the legend's right margin
    expect(remove.compareDocumentPosition(why) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(why.parentElement).toBe(remove.parentElement);
    expect(why.parentElement).toHaveClass('flex-wrap', 'justify-end');
    expect(group.querySelector('legend')).toHaveClass('float-left', 'mr-3');
    const copy = within(screen.getByTestId('plan-copy'));
    expect(copy.getByTestId('plan-copy-apply').compareDocumentPosition(copy.getByText('Choose a plan to copy first.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(within(products).getByRole('button', { name: 'Add product' }));
    expect(within(products).getByRole('group', { name: 'Product 2' })).toBeTruthy();
    expect(within(products).getByRole('button', { name: 'Remove product 1' })).not.toBeDisabled();
    expect(document.getElementById('slice-0-product')).not.toBeNull();
    expect(document.getElementById('slice-1-product')).not.toBeNull();
  });

  it('copy: every plan after focus; disabled with its reason until chosen; copies content, not the window or name', async () => {
    const second = plan(version({ id: 'w1', planId: 'p9', headerTarget: '500', distribution: 'equal' }), { id: 'p9', name: 'Older plan' });
    calls = stubPlanWorld({ plan: plan(V1_REASON), versions: [V1_REASON] }, (call) => {
      if (!call.url.pathname.endsWith('/production-plans')) return call.url.pathname.endsWith('/production-plans/p9/versions/1') ? jsonResponse(200, second.version) : undefined;
      return call.url.searchParams.get('cursor') ? jsonResponse(200, listPage([second])) : jsonResponse(200, listPage([plan(V1_REASON)], 'next'));
    });
    open('/planning/plans/new');
    const copy = await screen.findByTestId('plan-copy', undefined, { timeout: 15000 });
    const apply = within(copy).getByTestId('plan-copy-apply');
    expect(apply).toBeDisabled();
    expect(within(copy).getByText('Choose a plan to copy first.')).toBeTruthy();
    const field = within(copy).getByRole('combobox', { name: 'Plan to copy' });
    // 35.1: the plan search is a 40 px form field, level with "Copy into this plan" and the fields below
    expect(field.parentElement).toHaveClass('h-10');
    expect(field.parentElement).not.toHaveClass('h-9');
    fireEvent.click(within(copy).getByRole('button', { name: 'Open the plan to copy list' }));
    await within(copy).findByRole('option', { name: /Extruder1/ });
    // using the field loads the remaining pages (page 9's plan search)
    fireEvent.focusIn(field);
    fireEvent.click(await within(copy).findByRole('option', { name: /Older plan/ }));
    await waitFor(() => expect(apply).not.toBeDisabled());
    fireEvent.click(apply);
    expect((screen.getByLabelText(/^Plan target/) as HTMLInputElement).value).toBe('500');
    expect((screen.getByLabelText(/^Name/) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(/^Distribution/) as HTMLSelectElement).value).toBe('equal');
  });

  it('new version: the band alone names the unit, no Unit field and no "Plan" part; the unit is still sent (35.4)', async () => {
    const hang = () => new Promise<Response>(() => undefined) as unknown as Response;
    calls = stubPlanWorld({ plan: plan(V1_REASON), versions: [V1_REASON] }, (call) => (call.method === 'POST' ? hang() : undefined));
    open('/planning/plans/p1/versions/new');
    const form = await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    expect(legends(form)).toEqual(['Window', 'Targets', 'Products']);
    expect(within(form).queryByLabelText(/^Unit/)).toBeNull();
    expect(form.textContent).not.toContain('A new version keeps the unit of the plan');
    await waitFor(() => expect(screen.getByTestId('plan-form-band').textContent).toContain('HDPE Extruder 1'));
    fireEvent.change(screen.getByLabelText(/^Change reason/), { target: { value: 'New rate' } });
    fireEvent.click(screen.getByTestId('plan-save'));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Create version' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ unitId: 'u1', changeReason: 'New rate' }));
  });

  it('a later draft keeps the plan’s unit as a new version does: no Unit field and no "Plan" part, the stored unit still sent; a version 1 draft keeps its Unit (35.11, owner D28)', async () => {
    const draft = { ...DRAFT2, periodsGeneratedAt: null };
    calls = stubPlanWorld({ plan: plan(draft), versions: [V1, draft] }, (call) => (call.method === 'PATCH' ? jsonResponse(200, draft) : undefined));
    const first = open('/planning/plans/p1/versions/2/edit');
    const form = await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    await waitFor(() => expect(legends(form)).toEqual(['Window', 'Targets', 'Products']));
    expect(within(form).queryByLabelText(/^Unit/)).toBeNull();
    await waitFor(() => expect(screen.getByTestId('plan-form-band').textContent).toContain('HDPE Extruder 1'));
    fireEvent.click(screen.getByTestId('plan-save'));
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({ unitId: 'u1' }));
    first.unmount();
    const one = { ...DRAFT1 };
    stubPlanWorld({ plan: plan(one), versions: [one] });
    open('/planning/plans/p1/versions/1/edit');
    const unit = (await screen.findByLabelText(/^Unit/, undefined, { timeout: 15000 })) as HTMLSelectElement;
    expect(unit).not.toBeDisabled();
    expect(legends(screen.getByTestId('plan-form'))).toEqual(['Plan', 'Window', 'Targets', 'Products']);
  });

  it('non-writer: the refusal on every route, no form; version modes keep "Plan" at the band end', async () => {
    actAs('production_accountant', 'sara');
    const first = open('/planning/plans/new');
    expect(await screen.findByText(/Your role in this plant can view plans but not change them\./, undefined, { timeout: 15000 })).toBeTruthy();
    expect(screen.getByText(/Production engineers and manager approvers create and change plans\./)).toBeTruthy();
    expect(screen.queryByTestId('plan-form')).toBeNull();
    expect(screen.getByRole('link', { name: 'All plans' }).getAttribute('href')).toBe('/planning');
    first.unmount();
    open('/planning/plans/p1/versions/new');
    const band = await screen.findByTestId('plan-form-band');
    expect(within(band).getByRole('link', { name: 'Plan' }).getAttribute('href')).toBe('/planning/plans/p1');
    expect(screen.queryByTestId('plan-form')).toBeNull();
  });

  it('wrong addresses: approved, submitted and an open version show a notice with the right link', async () => {
    const first = open('/planning/plans/p1/versions/1/edit');
    const frozen = await screen.findByTestId('plan-form-notice', undefined, { timeout: 15000 });
    expect(frozen.textContent).toContain('Version 1 is approved: approved versions never change.');
    expect(within(frozen).getByRole('link', { name: 'New version' })).toBeTruthy();
    expect(within(screen.getByTestId('plan-form-band')).getByRole('link', { name: 'Plan' })).toBeTruthy();
    first.unmount();
    stubPlanWorld({ plan: plan(SUBMITTED2), versions: [V1, SUBMITTED2] });
    const second = open('/planning/plans/p1/versions/2/edit');
    expect((await screen.findByTestId('plan-form-notice')).textContent).toContain('Version 2 is submitted for approval: an approver returns it to draft before it changes.');
    second.unmount();
    stubPlanWorld({ plan: plan(DRAFT2), versions: [V1, DRAFT2] });
    open('/planning/plans/p1/versions/new');
    const opened = await screen.findByTestId('plan-form-notice');
    expect(opened.textContent).toContain('Version 2 is still open: change it instead of opening another.');
    expect(within(opened).getByRole('link', { name: 'Edit draft' }).getAttribute('href')).toBe('/planning/plans/p1/versions/2/edit');
    expect(screen.queryByTestId('plan-form')).toBeNull();
  });

  it('a generated draft warns that saving clears its periods; without periods no note', async () => {
    const generated = version({ ...DRAFT2, periodsGeneratedAt: '2026-10-20T06:00:00.000Z' });
    stubPlanWorld({ plan: plan(generated), versions: [V1, generated] });
    const first = open('/planning/plans/p1/versions/2/edit');
    expect((await screen.findByTestId('plan-generated-note', undefined, { timeout: 15000 })).textContent).toBe('Saving clears the generated periods: generate them again before approval.');
    first.unmount();
    stubPlanWorld({ plan: plan(DRAFT2), versions: [V1, { ...DRAFT2, periodsGeneratedAt: null }] });
    open('/planning/plans/p1/versions/2/edit');
    await screen.findByTestId('plan-form');
    expect(screen.queryByTestId('plan-generated-note')).toBeNull();
  });

  it('change reason kept: the stored reason opens, required on version 2, sent as is; optional on a version 1 draft', async () => {
    const draft = { ...DRAFT2, periodsGeneratedAt: null };
    calls = stubPlanWorld({ plan: plan(draft), versions: [V1, draft] }, (call) => (call.method === 'PATCH' ? jsonResponse(200, draft) : undefined));
    const first = open('/planning/plans/p1/versions/2/edit');
    const reason = (await screen.findByLabelText(/^Change reason/, undefined, { timeout: 15000 })) as HTMLTextAreaElement;
    // 35.12: a text area of three rows, as the approval and return reasons, so a long reason reads without scrolling sideways
    expect(reason.tagName).toBe('TEXTAREA');
    expect(reason.rows).toBe(3);
    expect(reason.value).toBe('Planning rate revised');
    expect(reason.getAttribute('aria-required')).toBe('true');
    fireEvent.click(screen.getByTestId('plan-save'));
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({ changeReason: 'Planning rate revised' }));
    first.unmount();
    calls = stubPlanWorld({ plan: plan(draft), versions: [V1, draft] });
    const second = open('/planning/plans/p1/versions/2/edit');
    fireEvent.change(await screen.findByLabelText(/^Change reason/), { target: { value: '' } });
    fireEvent.click(screen.getByTestId('plan-save'));
    expect(await screen.findByText('Say why this version changes the approved plan')).toBeTruthy();
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
    second.unmount();
    stubPlanWorld({ plan: plan(DRAFT1), versions: [DRAFT1] });
    open('/planning/plans/p1/versions/1/edit');
    expect((await screen.findByLabelText(/^Change reason/)).getAttribute('aria-required')).not.toBe('true');
  });

  it('Cancel returns to the back address, else the list or the plan page', async () => {
    const first = open('/planning/plans/p1/versions/new?back=%2Fplanning%2Fplans%2Fp1%3Fversion%3D1');
    await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/planning/plans/p1?version=1');
    first.unmount();
    const second = open('/planning/plans/new?back=%2Fplanning%3Fstate%3Ddraft');
    await screen.findByTestId('plan-form');
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/planning?state=draft');
    second.unmount();
    const third = open('/planning/plans/new');
    await screen.findByTestId('plan-form');
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/planning');
    third.unmount();
    open('/planning/plans/p1/versions/new');
    await screen.findByTestId('plan-form');
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/planning/plans/p1');
  });

  it('saving words: "Saving…" while a draft saves, "Creating…" on the confirmation while a version is created', async () => {
    const draft = { ...DRAFT2, periodsGeneratedAt: null };
    const hang = () => new Promise<Response>(() => undefined) as unknown as Response;
    stubPlanWorld({ plan: plan(draft), versions: [V1, draft] }, (call) => (call.method === 'PATCH' ? hang() : undefined));
    const first = open('/planning/plans/p1/versions/2/edit');
    fireEvent.click(await screen.findByTestId('plan-save', undefined, { timeout: 15000 }));
    await waitFor(() => expect(screen.getByTestId('plan-save').textContent).toBe('Saving…'));
    first.unmount();
    stubPlanWorld({ plan: plan(V1_REASON), versions: [V1_REASON] }, (call) => (call.method === 'POST' ? hang() : undefined));
    open('/planning/plans/p1/versions/new');
    fireEvent.change(await screen.findByLabelText(/^Change reason/), { target: { value: 'New rate' } });
    fireEvent.click(screen.getByTestId('plan-save'));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create version' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /Creating…/ })).toBeTruthy());
  });
});
