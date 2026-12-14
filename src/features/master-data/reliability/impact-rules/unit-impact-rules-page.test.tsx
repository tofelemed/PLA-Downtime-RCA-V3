import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import { actAs } from '@/test/acting-user';
import { hdpeClockView } from '@/test/plant-clock-view';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { V2ApiError } from '@/api/v2/errors';
import { impactRuleCreateBody, validateImpactRuleForm, emptyImpactRuleForm } from './impact-rule-form-model';
import { refusedStepOf } from './use-impact-rule-create';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
/** the HDPE plant clock: these pages wait for the server's production day (1.9 review fix 13) */
const CLOCK = { plantClock: hdpeClockView() };

const { UnitImpactRulesPage } = await import('./unit-impact-rules-page');

const PUMP = { id: 'a1', code: 'P-101', name: 'Feed pump', unitId: 'u1', assetType: 'Pump', retiredAt: null, rowVersion: 1 };
const SPARE = { id: 'a2', code: 'P-101B', name: 'Spare feed pump', unitId: 'u1', assetType: 'Pump', retiredAt: null, rowVersion: 1 };
const RULE: UnitImpactRuleView = {
  id: 'r1', unitId: 'u1', assetId: 'a1', mode: 'fractional', fraction: '0.5', standbyAssetId: 'a2', takeoverSeconds: 60, reason: 'one of two trains',
  version: 1, state: 'approved', effectiveFrom: '2027-01-01T00:00:00.000Z', effectiveTo: null, createdBy: 'someone', approvedBy: 'manager', approvedAt: '2027-01-01T00:00:00.000Z',
  rowVersion: 1, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z',
};

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path.endsWith('/assets')) return jsonResponse(200, listPage([PUMP, SPARE]));
  if (path.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'u1', code: 'EXT-1', name: 'Extruder 1', rowVersion: 1 }]));
  if (path.endsWith('/unit-impact-rules')) return jsonResponse(200, listPage([RULE]));
  return undefined;
}

/** Add rule opens once the plant zone is known (the form converts typed plant-local times, 1.9 review fix 10). */
async function openAdd() {
  const add = await screen.findByTestId('impact-rule-new');
  await waitFor(() => expect(add).toBeEnabled());
  fireEvent.click(add);
}

const next = () => fireEvent.click(within(screen.getByTestId('impact-rule-dialog')).getByRole('button', { name: 'Next' }));

/** Rule → Standby → Why and validity → Review, as a writer fills a draft in the step form. */
async function fillDraft() {
  await openAdd();
  const dialog = await screen.findByTestId('impact-rule-dialog');
  await within(dialog).findByRole('option', { name: 'Extruder 1' });
  await waitFor(() => expect(within(dialog).getAllByRole('option', { name: 'Feed pump · P-101' }).length).toBeGreaterThan(0));
  fireEvent.change(within(dialog).getByLabelText('Unit'), { target: { value: 'u1' } });
  fireEvent.change(within(dialog).getByLabelText('Asset'), { target: { value: 'a1' } });
  next();
  expect(await within(dialog).findByLabelText('Takeover window (s)')).toHaveValue('60');
  next();
  fireEvent.change(await within(dialog).findByLabelText('Why'), { target: { value: 'one of two trains' } });
  fireEvent.change(within(dialog).getByLabelText('Effective from date'), { target: { value: '2027-02-01' } });
  next();
  expect(await within(dialog).findByTestId('impact-rule-review')).toHaveTextContent('one of two trains');
}

const renderPage = (entry = '/master-data/unit-impact-rules') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}><UnitImpactRulesPage /></MemoryRouter>
    </QueryClientProvider>,
  );

describe('Unit impact rules page (plan 1.10, SME Q5 + D9)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('lists a rule with its share lost and the standby that takes over; a reliability engineer may add one', async () => {
    stubV2Fetch(reply, CLOCK);
    actAs('reliability_engineer');
    renderPage();
    const table = await screen.findByRole('table', { name: 'Unit impact rules' });
    expect(await within(table).findByText('Partial: 50 % of the rate')).toBeInTheDocument();
    expect(within(table).getByText('P-101B')).toHaveAttribute('title', 'Spare feed pump');
    expect(screen.queryByTestId('impact-rule-dialog')).toBeNull();
    await openAdd();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Add unit impact rule')).toBeInTheDocument();
    expect(within(dialog).getByText('A draft until a manager approver other than you approves it')).toBeInTheDocument();
    expect(within(dialog).getByTestId('impact-rule-form')).toBeInTheDocument();
  });

  it('a new draft rule ends in the success screen; View rule opens its row; Add another starts a fresh form', async () => {
    const calls = stubV2Fetch((call) => (call.method === 'POST' && call.url.pathname.endsWith('/unit-impact-rules') ? jsonResponse(201, { ...RULE, id: 'r2', state: 'draft', version: 2 }) : reply(call)), CLOCK);
    actAs('reliability_engineer');
    renderPage();
    await screen.findByRole('table', { name: 'Unit impact rules' });
    await fillDraft();
    fireEvent.click(screen.getByRole('button', { name: 'Add draft rule' }));
    const result = await screen.findByTestId('step-result-success');
    expect(within(result).getByText('Draft rule version 2 added')).toBeInTheDocument();
    expect(within(result).getByText('Feed pump · P-101 on Extruder 1')).toBeInTheDocument();
    expect(within(result).getByRole('link', { name: 'View rule' })).toHaveAttribute('href', '/master-data/unit-impact-rules?unitId=u1#unit-impact-rule-r2');
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0].body).toMatchObject({ unitId: 'u1', assetId: 'a1', mode: 'full_stop', fraction: null, standbyAssetId: null, takeoverSeconds: 60, reason: 'one of two trains' });
    fireEvent.click(within(result).getByRole('button', { name: 'Add another' }));
    const dialog = await screen.findByTestId('impact-rule-dialog');
    expect(within(dialog).getByTestId('impact-rule-form')).toBeInTheDocument();
    expect((within(dialog).getByLabelText('Asset') as HTMLSelectElement).value).toBe('');
  });

  it('honours ?unitId=: the list is filtered on the server, 20 per page, and Add rule preselects the unit', async () => {
    const calls = stubV2Fetch(reply, CLOCK);
    actAs('reliability_engineer');
    renderPage('/master-data/unit-impact-rules?unitId=u1');
    await screen.findByRole('table', { name: 'Unit impact rules' });
    const listCall = calls.find((c) => c.url.pathname.endsWith('/unit-impact-rules'));
    expect(listCall?.url.searchParams.get('unitId')).toBe('u1');
    expect(listCall?.url.searchParams.get('limit')).toBe('20');
    expect(screen.queryByRole('button', { name: /Load more/ })).toBeNull();
    await openAdd();
    const form = await screen.findByTestId('impact-rule-form');
    await within(form).findByRole('option', { name: 'Extruder 1' });
    expect((within(form).getByLabelText('Unit') as HTMLSelectElement).value).toBe('u1');
  });

  it('without a unit in the address every unit is listed; the form starts empty and Next says why it waits', async () => {
    const calls = stubV2Fetch(reply, CLOCK);
    actAs('reliability_engineer');
    renderPage();
    await screen.findByRole('table', { name: 'Unit impact rules' });
    expect(calls.find((c) => c.url.pathname.endsWith('/unit-impact-rules'))?.url.searchParams.has('unitId')).toBe(false);
    await openAdd();
    const dialog = await screen.findByTestId('impact-rule-dialog');
    expect((within(dialog).getByLabelText('Unit') as HTMLSelectElement).value).toBe('');
    expect(within(dialog).getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(within(dialog).getByTestId('disabled-reason')).toHaveTextContent('Choose the unit');
  });

  it('a refused draft ends in the failure screen with the overlapping versions; Back returns to the validity with the input kept', async () => {
    const overlap = errorBody('VERSION_OVERLAP', 'The rule overlaps an approved version', {
      conflicts: [{ id: 'r1', version: 1, effectiveFrom: '2027-01-01T00:00:00.000Z', effectiveTo: null }],
    });
    stubV2Fetch((call) => (call.method === 'POST' && call.url.pathname.endsWith('/unit-impact-rules') ? jsonResponse(409, overlap) : reply(call)), CLOCK);
    actAs('reliability_engineer');
    renderPage();
    await screen.findByRole('table', { name: 'Unit impact rules' });
    await fillDraft();
    fireEvent.click(screen.getByRole('button', { name: 'Add draft rule' }));
    const failure = await screen.findByTestId('step-result-error');
    expect(within(failure).getByText('The rule was not added')).toBeInTheDocument();
    expect(within(failure).getByTestId('save-failure-alert')).toBeInTheDocument();
    expect(within(failure).getByTestId('impact-rule-conflicts')).toHaveTextContent('Version 1');
    fireEvent.click(within(failure).getByRole('button', { name: 'Back to the form' }));
    expect((await screen.findByLabelText('Why') as HTMLInputElement).value).toBe('one of two trains');
  });

  it('the form checks the shape the server validates and sends the share as a 0..1 decimal', () => {
    const values = { ...emptyImpactRuleForm(), unitId: 'u1', assetId: 'a1', mode: 'fractional' as const, percent: '50', reason: 'one of two trains', effectiveFrom: '2027-01-01T00:00' };
    expect(validateImpactRuleForm({ ...values, percent: '150', standbyAssetId: 'a1' }, 'Asia/Tehran')).toMatchObject({
      fraction: 'Enter the share lost, above 0 and at most 100 %',
      standbyAssetId: 'The standby is another asset',
    });
    expect(validateImpactRuleForm(values, 'Asia/Tehran')).toEqual({});
    expect(impactRuleCreateBody(values, 'Asia/Tehran')).toMatchObject({ mode: 'fractional', fraction: '0.5', standbyAssetId: null, takeoverSeconds: 60 });
  });

  it('a refusal on a field opens the step that holds it; an overlap opens the validity', () => {
    const refused = (status: number, code: string, fieldErrors: { field: string; message: string }[] = []) =>
      new V2ApiError(status, { code, message: 'refused', fieldErrors, correlationId: null, retryable: false });
    expect(refusedStepOf(refused(422, 'VALIDATION_FAILED', [{ field: 'takeoverSeconds', message: 'takeoverSeconds is too long' }]))).toBe(1);
    expect(refusedStepOf(refused(409, 'VERSION_OVERLAP'))).toBe(2);
    expect(refusedStepOf(refused(403, 'FORBIDDEN_ROLE'))).toBe(0);
  });
});

// Configuration cleanup (24 Oct 2026; owner 14 Dec 2026): the Rules card, "?" and "Add rule" at the right end of its head
describe('Unit impact rules cleanup', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('has no description; the table sits in the Rules card; effective dates carry no zone line', async () => {
    stubV2Fetch(reply, CLOCK);
    renderPage();
    const card = await screen.findByTestId('impact-rules-card');
    expect(screen.queryByText(/How a stop of one piece of equipment affects its unit/)).toBeNull();
    expect(within(card).getByRole('heading', { level: 2, name: 'Rules' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'About this card: Rules' })).toBeInTheDocument();
    await within(card).findByText('Partial: 50 % of the rate');
    expect(card).not.toHaveTextContent(/Asia\/|\+0\d:\d\d|UTC/);
  });

  it('Add unit impact rule: no help in the dialog, Unit focused, Cancel first, Esc closes', async () => {
    stubV2Fetch(reply, CLOCK);
    actAs('reliability_engineer');
    renderPage();
    await openAdd();
    const dialog = await screen.findByTestId('impact-rule-dialog');
    expect(within(dialog).queryByRole('button', { name: /^About / })).toBeNull();
    await waitFor(() => expect(within(dialog).getByLabelText('Unit')).toHaveFocus());
    const names = within(dialog).getAllByRole('button').map((button) => button.textContent?.trim());
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Next'));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('impact-rule-dialog')).toBeNull());
  });
});
