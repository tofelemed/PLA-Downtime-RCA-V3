import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, type V2Call } from '@/test/v2-fetch';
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
const hang = () => new Promise<Response>(() => undefined) as unknown as Response;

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

const steps = () => within(screen.getByTestId('step-indicator')).getAllByRole('listitem').map((item) => item.textContent?.replace(/^\d/, ''));
const nextButton = () => screen.getByRole('button', { name: 'Next' });
/** why the step's Next (or the save) is closed, beside it */
const reason = () => document.getElementById('plan-form-blocked')?.textContent ?? null;
const next = () => fireEvent.click(nextButton());

/** Types a plant date and time into a date-and-time field ("Window start date" / "Window start time"). */
function typeDateTime(label: string, date: string, time: string) {
  const day = screen.getByLabelText(`${label} date`);
  fireEvent.change(day, { target: { value: date } });
  fireEvent.blur(day);
  const clock = screen.getByLabelText(`${label} time`);
  fireEvent.change(clock, { target: { value: time } });
  fireEvent.blur(clock);
}

/** The new plan's first step filled: name, unit and window. */
async function fillPlanStep() {
  fireEvent.change(await screen.findByLabelText(/^Name/, undefined, { timeout: 15000 }), { target: { value: 'November plan' } });
  const unit = screen.getByLabelText(/^Unit/) as HTMLSelectElement;
  await waitFor(() => expect(unit.options.length).toBeGreaterThan(1));
  fireEvent.change(unit, { target: { value: 'u1' } });
  typeDateTime('Window start', '2026-11-01', '06:00');
  typeDateTime('Window end', '2026-11-02', '06:00');
  await waitFor(() => expect(nextButton()).toBeEnabled());
}

/** Next until the review, for a version form whose steps are prefilled. */
async function toReview() {
  await screen.findByTestId('plan-form-step-plan', undefined, { timeout: 15000 });
  for (const step of ['targets', 'products', 'review']) {
    await waitFor(() => expect(nextButton()).toBeEnabled());
    next();
    await screen.findByTestId(`plan-form-step-${step}`);
  }
}

const save = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('page 35 — plan form, step-wise (owner 13 Dec 2026)', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('production_engineer', 'leila');
    calls = stubPlanWorld({ plan: plan(V1_REASON), versions: [V1_REASON] });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the parent link and the three titles; no breadcrumb and no description', async () => {
    const first = open('/planning/plans/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'New plan' }, { timeout: 15000 })).toBeTruthy();
    const parent = within(screen.getByRole('banner')).getByTestId('page-parent');
    expect([parent.textContent, parent.getAttribute('href')]).toEqual(['Plans', '/planning']);
    expect(screen.queryByText('Daily operations')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByText(/Saved as draft version 1/)).toBeNull();
    first.unmount();
    open('/planning/plans/p1/versions/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'New version' })).toBeTruthy();
    expect(within(screen.getByRole('banner')).getByTestId('page-parent').getAttribute('href')).toBe('/planning/plans/p1');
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

  it('steps: Plan & window → Targets → Products → Review; Next says why it is closed; no "?" and no hints under the fields', async () => {
    open('/planning/plans/new');
    const form = await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    expect(steps()).toEqual(['Plan & window', 'Targets', 'Products', 'Review']);
    expect(within(form).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(within(form).queryByText('The window ends just before this time.')).toBeNull();
    expect(within(form).queryByText('Default: the accounting baseline')).toBeNull();
    expect(nextButton()).toBeDisabled();
    expect(reason()).toBe('Enter a name.');
    // shorter inputs: each field as wide as its content from 640 px, the selects at the form height
    expect(screen.getByLabelText(/^Name/).closest('div.space-y-1')).toHaveClass('sm:w-80');
    for (const select of form.querySelectorAll('select')) expect(select.className).toMatch(/\bh-10\b/);
    await fillPlanStep();
    next();
    await screen.findByTestId('plan-form-step-targets');
    expect(screen.getByLabelText(/^Plan target/)).toBeTruthy();
    expect(within(form).queryByText('Quantity in the product profile unit')).toBeNull();
    // a time basis calculates its target: the field leaves
    fireEvent.change(screen.getByLabelText(/^Basis/), { target: { value: 'time' } });
    expect(screen.queryByLabelText(/^Plan target/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/^Basis/), { target: { value: 'manual' } });
    next();
    const products = await screen.findByTestId('plan-form-step-products');
    expect(reason()).toBe('Choose a product.');
    expect(within(products).getByRole('group', { name: 'Manual shift targets' })).toBeTruthy();
    // the weight is asked for only with explicit product weights
    expect(within(products).queryByLabelText(/^Weight/)).toBeNull();
    expect(within(products).queryByText('Replaces the plan target for this product.')).toBeNull();
    expect(form.textContent).not.toMatch(/slice|header target|server/i);
  });

  it('products: a remove that says why with one product; "Add product" adds a second; weights with explicit weights only', async () => {
    open('/planning/plans/new');
    const copy = within(await screen.findByTestId('plan-copy', undefined, { timeout: 15000 }));
    expect(copy.getByTestId('plan-copy-apply').compareDocumentPosition(copy.getByText('Choose a plan to copy first.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await fillPlanStep();
    next();
    fireEvent.change(await screen.findByLabelText(/^Distribution/), { target: { value: 'explicit_weights' } });
    next();
    const products = await screen.findByTestId('slices');
    const group = within(products).getByRole('group', { name: 'Product 1' });
    const remove = within(products).getByRole('button', { name: 'Remove product 1' });
    const why = within(products).getByText('A plan needs at least one product.');
    expect(remove).toBeDisabled();
    expect(remove.compareDocumentPosition(why) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(why.parentElement).toBe(remove.parentElement);
    expect(group.querySelector('legend')).toHaveClass('float-left', 'mr-3');
    expect(within(products).getByLabelText(/^Weight/)).toBeTruthy();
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
    expect(field.parentElement).toHaveClass('h-8');
    fireEvent.click(within(copy).getByRole('button', { name: 'Open the plan to copy list' }));
    await within(copy).findByRole('option', { name: /Extruder1/ });
    fireEvent.focusIn(field);
    fireEvent.click(await within(copy).findByRole('option', { name: /Older plan/ }));
    await waitFor(() => expect(apply).not.toBeDisabled());
    fireEvent.click(apply);
    expect((screen.getByLabelText(/^Name/) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(/^Unit/) as HTMLSelectElement).value).toBe('u1');
    await fillPlanStep();
    next();
    expect(((await screen.findByLabelText(/^Plan target/)) as HTMLInputElement).value).toBe('500');
    expect((screen.getByLabelText(/^Distribution/) as HTMLSelectElement).value).toBe('equal');
  });

  it('new plan saved: the success result with "Open plan" (primary) and "All plans" (secondary)', async () => {
    calls = stubPlanWorld({ plan: plan(V1_REASON), versions: [V1_REASON] }, (call) => (call.method === 'POST' ? jsonResponse(201, plan(DRAFT1, { id: 'p7' })) : undefined));
    open('/planning/plans/new');
    await fillPlanStep();
    next();
    fireEvent.change(await screen.findByLabelText(/^Plan target/), { target: { value: '672' } });
    next();
    fireEvent.change(await screen.findByRole('combobox', { name: /^Product/ }), { target: { value: 'prod-a' } });
    next();
    const review = await screen.findByTestId('plan-form-review');
    expect(review.textContent).toContain('Name:November plan');
    expect(review.textContent).toContain('Plan target:672');
    save('Save draft');
    const result = await screen.findByTestId('step-result-success');
    expect(result.textContent).toContain('Plan saved as draft version 1');
    expect(within(result).getByRole('link', { name: 'Open plan' }).getAttribute('href')).toBe('/planning/plans/p7');
    const list = within(result).getByRole('link', { name: 'All plans' });
    expect(list.getAttribute('href')).toBe('/planning');
    expect(list).toHaveClass('bg-surface-raised');
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ name: 'November plan', unitId: 'u1', headerTarget: '672', slices: [{ productId: 'prod-a' }] });
  });

  it('new version: the window step first, no Unit field; the reason closes Create version; confirm, the unit sent, the result', async () => {
    calls = stubPlanWorld({ plan: plan(V1_REASON), versions: [V1_REASON] }, (call) => (call.method === 'POST' ? jsonResponse(201, DRAFT2) : undefined));
    open('/planning/plans/p1/versions/new');
    await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    expect(steps()).toEqual(['Window', 'Targets', 'Products', 'Review']);
    expect(screen.queryByLabelText(/^Unit/)).toBeNull();
    await toReview();
    const create = screen.getByRole('button', { name: 'Create version' });
    expect(create).toBeDisabled();
    expect(reason()).toBe('Say why this version changes the approved plan.');
    fireEvent.change(screen.getByLabelText(/^Change reason/), { target: { value: 'New rate' } });
    save('Create version');
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Create version' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ unitId: 'u1', changeReason: 'New rate' }));
    expect((await screen.findByTestId('step-result-success')).textContent).toContain('Version 2 created as a draft');
  });

  it('the saved result stays after the draft reloads with its new row version (the form is not remounted)', async () => {
    const draft = { ...DRAFT2, periodsGeneratedAt: null };
    const bumped = { ...draft, rowVersion: draft.rowVersion + 1 };
    let saved = false;
    calls = stubPlanWorld({ plan: plan(draft), versions: [V1, draft] }, (call) => {
      if (call.method === 'PATCH') {
        saved = true;
        return jsonResponse(200, bumped);
      }
      return saved && call.method === 'GET' && call.url.pathname.endsWith('/versions/2') ? jsonResponse(200, bumped) : undefined;
    });
    open('/planning/plans/p1/versions/2/edit');
    await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    await toReview();
    save('Save draft');
    expect((await screen.findByTestId('step-result-success')).textContent).toContain('Draft version 2 saved');
    await waitFor(() => expect(calls.filter((call) => call.method === 'GET' && call.url.pathname.endsWith('/versions/2')).length).toBeGreaterThan(1));
    expect(screen.getByTestId('step-result-success').textContent).toContain('Draft version 2 saved');
  });

  it('a later draft keeps the plan’s unit: no Unit field, the stored unit still sent; a version 1 draft keeps its Unit (35.11, owner D28)', async () => {
    const draft = { ...DRAFT2, periodsGeneratedAt: null };
    calls = stubPlanWorld({ plan: plan(draft), versions: [V1, draft] }, (call) => (call.method === 'PATCH' ? jsonResponse(200, draft) : undefined));
    const first = open('/planning/plans/p1/versions/2/edit');
    await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    expect(steps()[0]).toBe('Window');
    expect(screen.queryByLabelText(/^Unit/)).toBeNull();
    await toReview();
    save('Save draft');
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({ unitId: 'u1' }));
    expect((await screen.findByTestId('step-result-success')).textContent).toContain('Draft version 2 saved');
    first.unmount();
    stubPlanWorld({ plan: plan(DRAFT1), versions: [DRAFT1] });
    open('/planning/plans/p1/versions/1/edit');
    const unit = (await screen.findByLabelText(/^Unit/, undefined, { timeout: 15000 })) as HTMLSelectElement;
    expect(unit).not.toBeDisabled();
    expect(steps()[0]).toBe('Plan & window');
  });

  it('a refusal ends in the failure result; "Back to the form" returns to the review with the full refusal', async () => {
    const draft = { ...DRAFT2, periodsGeneratedAt: null };
    stubPlanWorld({ plan: plan(draft), versions: [V1, draft] }, (call) => (call.method === 'PATCH' ? jsonResponse(409, errorBody('PLAN_OVERLAP', 'overlap')) : undefined));
    open('/planning/plans/p1/versions/2/edit');
    await toReview();
    save('Save draft');
    const failed = await screen.findByTestId('step-result-error');
    expect(failed).toHaveAttribute('role', 'alert');
    fireEvent.click(within(failed).getByRole('button', { name: 'Back to the form' }));
    expect(await screen.findByTestId('plan-form-step-review')).toBeTruthy();
    expect(screen.getByTestId('refusal').getAttribute('data-code')).toBe('PLAN_OVERLAP');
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

  it('a generated draft warns on the review that saving clears its periods; without periods no note', async () => {
    const generated = version({ ...DRAFT2, periodsGeneratedAt: '2026-10-20T06:00:00.000Z' });
    stubPlanWorld({ plan: plan(generated), versions: [V1, generated] });
    const first = open('/planning/plans/p1/versions/2/edit');
    await toReview();
    expect(screen.getByTestId('plan-generated-note').textContent).toBe('Saving clears the generated periods: generate them again before approval.');
    first.unmount();
    stubPlanWorld({ plan: plan(DRAFT2), versions: [V1, { ...DRAFT2, periodsGeneratedAt: null }] });
    open('/planning/plans/p1/versions/2/edit');
    await toReview();
    expect(screen.queryByTestId('plan-generated-note')).toBeNull();
  });

  it('change reason kept: the stored reason opens, required on version 2, sent as is; optional on a version 1 draft', async () => {
    const draft = { ...DRAFT2, periodsGeneratedAt: null };
    calls = stubPlanWorld({ plan: plan(draft), versions: [V1, draft] }, (call) => (call.method === 'PATCH' ? jsonResponse(200, draft) : undefined));
    const first = open('/planning/plans/p1/versions/2/edit');
    await toReview();
    const field = screen.getByLabelText(/^Change reason/) as HTMLTextAreaElement;
    // 35.12: a text area of three rows, as the approval and return reasons
    expect(field.tagName).toBe('TEXTAREA');
    expect(field.rows).toBe(3);
    expect(field.value).toBe('Planning rate revised');
    expect(field.getAttribute('aria-required')).toBe('true');
    expect(screen.getAllByText(/^Change reason/)).toHaveLength(1);
    save('Save draft');
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({ changeReason: 'Planning rate revised' }));
    first.unmount();
    calls = stubPlanWorld({ plan: plan(draft), versions: [V1, draft] });
    const second = open('/planning/plans/p1/versions/2/edit');
    await toReview();
    fireEvent.change(screen.getByLabelText(/^Change reason/), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    expect(reason()).toBe('Say why this version changes the approved plan.');
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
    second.unmount();
    stubPlanWorld({ plan: plan(DRAFT1), versions: [DRAFT1] });
    open('/planning/plans/p1/versions/1/edit');
    await toReview();
    expect(screen.getByLabelText(/^Change reason/).getAttribute('aria-required')).not.toBe('true');
  });

  it('Cancel returns to the back address, else the list or the plan page', async () => {
    const first = open('/planning/plans/p1/versions/new?back=%2Fplanning%2Fplans%2Fp1%3Fversion%3D1');
    await screen.findByTestId('plan-form', undefined, { timeout: 15000 });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/planning/plans/p1?version=1'));
    first.unmount();
    const second = open('/planning/plans/new?back=%2Fplanning%3Fstate%3Ddraft');
    await screen.findByTestId('plan-form');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/planning?state=draft'));
    second.unmount();
    const third = open('/planning/plans/new');
    await screen.findByTestId('plan-form');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/planning'));
    third.unmount();
    open('/planning/plans/p1/versions/new');
    await screen.findByTestId('plan-form');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/planning/plans/p1'));
  });

  it('saving words: "Saving…" while a draft saves, "Creating…" on the confirmation while a version is created', async () => {
    const draft = { ...DRAFT2, periodsGeneratedAt: null };
    stubPlanWorld({ plan: plan(draft), versions: [V1, draft] }, (call) => (call.method === 'PATCH' ? hang() : undefined));
    const first = open('/planning/plans/p1/versions/2/edit');
    await toReview();
    save('Save draft');
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    first.unmount();
    stubPlanWorld({ plan: plan(V1_REASON), versions: [V1_REASON] }, (call) => (call.method === 'POST' ? hang() : undefined));
    open('/planning/plans/p1/versions/new');
    await toReview();
    fireEvent.change(screen.getByLabelText(/^Change reason/), { target: { value: 'New rate' } });
    save('Create version');
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create version' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /Creating…/ })).toBeTruthy());
  });
});
