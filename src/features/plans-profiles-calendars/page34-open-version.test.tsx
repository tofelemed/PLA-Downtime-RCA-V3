import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { SEPARATION_OF_DUTIES_HINT } from '@/features/auth/approval-gate';
import { actAs } from '@/test/acting-user';
import { jsonResponse, type V2Call } from '@/test/v2-fetch';
import { narrow, openPlanPage, plan, stubPlanWorld, V1, V2_DRAFT, version } from './page34-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant' }) }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: false, targetSource: 'plan' }) }));

const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('section') as HTMLElement;
const SUBMITTED = version({ id: 'v2', version: 2, approvalState: 'submitted', approvedBy: null, approvedAt: null, createdAt: '2026-10-20T05:00:00.000Z', periodsGeneratedAt: '2026-10-20T06:00:00.000Z' });
const SUBMITTED_REVIEW = { submittedBy: 'leila', submittedAt: '2026-10-20T07:50:00.000Z', returnedBy: null, returnedAt: null, returnReason: null };
const PERIOD = { id: null, sliceId: 'sl1', productId: 'prod-a', unitId: 'u1', shiftInstanceId: 'si', calendarVersionId: 'c', utcStart: '2026-10-17T02:30:00.000Z', utcEnd: '2026-10-17T10:30:00.000Z', localDate: '2026-10-17', shiftName: 'A', scheduledSeconds: 28800, target: '224', planningCapacityQty: '224', sustainedCapacityQty: '240', quantityUom: 't', profileId: 'pr1', planningRateVersionId: 'r', sustainedRateVersionId: 'r', isExcluded: false, exclusionKind: null };
const previewOf = (total: string) => ({ version: 2, distribution: 'scheduled_capacity', headerTarget: '672', totals: [{ quantityUom: 't', target: total }], periods: [PERIOD], warnings: [{ code: 'missing_sustained_rate', at: '2026-10-17T02:30:00.000Z' }] });
const previewReply = (total: string) => (call: V2Call) => (call.url.pathname.endsWith('/generate-periods') ? jsonResponse(200, previewOf(total)) : undefined);

describe('page 34 — open version', () => {
  afterEach(() => vi.unstubAllGlobals());

  describe('a draft without generated periods', () => {
    beforeEach(() => stubPlanWorld({ plan: plan(V2_DRAFT), versions: [V1, V2_DRAFT] }));

    it('Periods card: "Not generated yet" with its "!", one primary, the unlabelled distribution select; Approval card: not submitted yet', async () => {
      actAs('production_engineer', 'leila');
      openPlanPage();
      const periods = await screen.findByTestId('open-version-actions', undefined, { timeout: 15000 });
      expect(within(periods).getByTestId('periods-generated').textContent).toBe('Not generated yet');
      // the "!" after it carries the rule on hover (owner P01 D4), no "?" on the card
      expect(within(periods).getByTestId('periods-not-generated')).toHaveAccessibleName('Approval needs generated periods.');
      expect(within(periods).queryByRole('button', { name: /^About this card/ })).toBeNull();
      expect(within(periods).getByTestId('plan-preview').textContent).toBe('Preview periods');
      expect(within(periods).getByTestId('plan-generate').className).toMatch(/border/);
      const select = within(periods).getByRole('combobox', { name: 'Distribution for the preview' }) as HTMLSelectElement;
      // 34.11: the Version card names the saved distribution, so its option reads "As saved"; the select takes the card's width below 640 px
      expect(select.selectedOptions[0].textContent).toBe('As saved');
      expect([...select.options].map((option) => option.textContent)).toEqual(['As saved', 'Proportional to scheduled planning capacity', 'Explicit product weights', 'Equal per eligible shift']);
      expect(select.className).toMatch(/(^| )w-full( |$)/);
      expect(select.className).toContain('sm:w-80');
      expect((select.closest('[data-testid="preview-distribution-field"]') as HTMLElement).className).toMatch(/min-w-0/);
      expect(periods.querySelector('label:not(.sr-only)')).toBeNull();
      const approval = card('Approval');
      expect(within(approval).getByText('Draft: not submitted yet.')).toBeTruthy();
      expect(within(approval).getByTestId('plan-submit')).toBeTruthy();
    });

    it('in force: the head line names the approved version that stays in force', async () => {
      actAs('production_accountant', 'sara');
      openPlanPage();
      expect((await screen.findByTestId('version-in-force')).textContent).toBe('Version 1 stays in force until this version is approved.');
      expect(screen.queryByTestId('plan-preview')).toBeNull();
      expect(within(card('Approval')).queryByTestId('plan-submit')).toBeNull();
    });

    it('version select: the version in force is marked, not the latest (34.13, owner D28)', async () => {
      actAs('production_accountant', 'sara');
      openPlanPage();
      await screen.findByTestId('plan-summary', undefined, { timeout: 15000 });
      const select = screen.getByRole('combobox', { name: 'Version' }) as HTMLSelectElement;
      await waitFor(() => expect([...select.options].map((o) => o.textContent)).toEqual(['Version 2 · Draft', 'Version 1 · Approved (in force)']));
      expect(select.selectedOptions[0].textContent).toBe('Version 2 · Draft');
    });

    it('the version in force opened while a draft is open says so (34.13)', async () => {
      actAs('production_accountant', 'sara');
      openPlanPage('/planning/plans/p1?version=1');
      expect((await screen.findByTestId('earlier-version-note', undefined, { timeout: 15000 })).textContent).toBe('Version 1 is in force: version 2 is an open draft.');
    });

    it('history, draft row: Approved "Not yet", Replaces the version in force on approval; wide and stacked (34.12)', async () => {
      actAs('production_accountant', 'sara');
      const first = openPlanPage();
      const history = await screen.findByTestId('version-history', undefined, { timeout: 15000 });
      const draft = () => (within(history).getAllByTestId('history-row').find((row) => row.dataset.version === '2') as HTMLElement).closest('tr') as HTMLElement;
      await waitFor(() => expect(draft().textContent).toContain('Not yet'));
      expect(draft().textContent).toContain('Version 1 on approval');
      expect(draft().textContent).not.toContain('Not approved');
      expect(draft().textContent).toContain('Shown');
      first.unmount();
      narrow();
      openPlanPage();
      const stacked = await screen.findByTestId('version-history', undefined, { timeout: 15000 });
      const row = () => (within(stacked).getAllByTestId('history-row').find((entry) => entry.dataset.version === '2') as HTMLElement).closest('tr') as HTMLElement;
      await waitFor(() => expect(row().textContent).toContain('Approved: Not yet\u00a0· Replaces: Version 1 on approval'));
      expect(row().textContent).not.toContain('Shown');
      const older = (within(stacked).getAllByTestId('history-row').find((entry) => entry.dataset.version === '1') as HTMLElement).closest('tr') as HTMLElement;
      expect(older.textContent).toContain('Approved: 18 Oct 16:00 · Reza\u00a0· Replaces: None');
      expect(within(older).getByRole('link', { name: 'Open version 1' })).toBeTruthy();
    });

    it('approve disabled before the periods exist, with its reason beside it', async () => {
      actAs('Manager', 'reza');
      openPlanPage();
      const approve = await screen.findByTestId('approve-plan-submit');
      expect(approve).toBeDisabled();
      expect(within(card('Approval')).getByText('Generate the periods first: approval needs them.')).toBeTruthy();
    });

    it('approve blocked by missing periods: "Generate periods" beside it runs the generation (setup flow B4)', async () => {
      actAs('Manager', 'reza');
      const calls = stubPlanWorld({ plan: plan(V2_DRAFT), versions: [V1, V2_DRAFT] }, (call) => (call.url.pathname.endsWith('/generate-periods') ? jsonResponse(202, { jobId: 'job-1' }) : undefined));
      openPlanPage();
      await screen.findByTestId('approve-plan-submit');
      const generate = within(card('Approval')).getByRole('button', { name: 'Generate periods' });
      fireEvent.click(generate);
      await waitFor(() => expect(calls.some((call) => call.url.pathname.endsWith('/generate-periods'))).toBe(true));
      const sent = calls.find((call) => call.url.pathname.endsWith('/generate-periods')) as V2Call;
      expect(sent.body).toEqual({ version: 2, preview: false });
    });

    it('preview: Σ as a status badge, one warning note, stacked rows on a phone', async () => {
      actAs('production_engineer', 'leila');
      stubPlanWorld({ plan: plan(V2_DRAFT), versions: [V1, V2_DRAFT] }, previewReply('672'));
      const first = openPlanPage();
      fireEvent.click(await screen.findByTestId('plan-preview'));
      const badge = await screen.findByTestId('sum-badge');
      expect(badge.getAttribute('data-tone')).toBe('success');
      expect(badge.querySelector('svg')).not.toBeNull();
      expect(badge.textContent).toBe('Σ 672 t = plan target');
      expect(screen.getByTestId('preview-warnings').textContent).toMatch(/^Preview warnings:/);
      first.unmount();
      narrow();
      stubPlanWorld({ plan: plan(V2_DRAFT), versions: [V1, V2_DRAFT] }, previewReply('650'));
      openPlanPage();
      fireEvent.click(await screen.findByTestId('plan-preview'));
      const mismatch = await screen.findByTestId('sum-badge');
      expect(mismatch.getAttribute('data-tone')).toBe('danger');
      expect(mismatch.textContent).toBe('Σ 650 t ≠ plan target 672 t');
      expect(within(screen.getByTestId('period-preview')).getAllByRole('columnheader')).toHaveLength(1);
    });
  });

  it('own version: the separation-of-duties reason is visible beside the disabled button; a SuperAdmin may approve', async () => {
    const own = version({ ...SUBMITTED, createdBy: 'reza' });
    stubPlanWorld({ plan: plan(own, { review: SUBMITTED_REVIEW }), versions: [V1, own] });
    actAs('Manager', 'reza');
    const first = openPlanPage();
    const approve = await screen.findByTestId('approve-plan-submit');
    expect(approve).toBeDisabled();
    expect(screen.getByTestId('sod-disabled')).toBeTruthy();
    expect(within(card('Approval')).getByText(SEPARATION_OF_DUTIES_HINT)).toBeTruthy();
    first.unmount();
    actAs('SuperAdmin', 'reza');
    openPlanPage();
    expect(await screen.findByTestId('approve-plan-submit')).not.toBeDisabled();
  });

  describe('a submitted, generated version 2', () => {
    let calls: V2Call[] = [];
    beforeEach(() => {
      actAs('Manager', 'reza');
      calls = stubPlanWorld({ plan: plan(SUBMITTED, { review: SUBMITTED_REVIEW }), versions: [V1, SUBMITTED] }, (call) => (call.url.pathname.endsWith('/approve') ? jsonResponse(200, { ...SUBMITTED, approvalState: 'approved' }) : undefined));
    });

    it('review line, disabled "Edit draft" with its reason, "Return to author…"', async () => {
      openPlanPage();
      const approval = await screen.findByTestId('approval-card');
      await waitFor(() => expect(within(approval).getByTestId('plan-submitted').textContent).toBe('Submitted for approval by Leila · 20 Oct 11:20'));
      const edit = within(card('Version 2')).getByTestId('plan-edit');
      expect(edit).toBeDisabled();
      expect(within(card('Version 2')).getByText('Submitted for approval: an approver returns it to draft before it changes.')).toBeTruthy();
      expect(within(approval).getByTestId('plan-return')).toBeTruthy();
    });

    it('approval dialog: what approval does, the optional reason with its hint, and the exact request', async () => {
      openPlanPage();
      fireEvent.click(await screen.findByTestId('approve-plan-submit'));
      const dialog = await screen.findByRole('alertdialog', { name: 'Approve plan version 2?' });
      expect(dialog.textContent).toContain('Version 1 is superseded.');
      expect(dialog.textContent).toContain('plan change proposal');
      expect(within(dialog).getByText('Replaces the change reason in the history.')).toBeTruthy();
      fireEvent.change(within(dialog).getByLabelText('Approval reason (optional)'), { target: { value: 'Rates reviewed' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Approve version' }));
      await waitFor(() => expect(calls.find((call) => call.method === 'POST' && call.url.pathname.endsWith('/approve'))?.body).toEqual({ expectedVersion: 2, reason: 'Rates reviewed' }));
    });
  });

  it('the hint goes once the version view keeps the approval reason apart (Ask 34.1)', async () => {
    const kept = version({ ...SUBMITTED, approvalReason: null });
    stubPlanWorld({ plan: plan(kept, { review: SUBMITTED_REVIEW }), versions: [V1, kept] });
    actAs('Manager', 'reza');
    openPlanPage();
    fireEvent.click(await screen.findByTestId('approve-plan-submit'));
    const dialog = await screen.findByRole('alertdialog', { name: 'Approve plan version 2?' });
    expect(within(dialog).queryByText('Replaces the change reason in the history.')).toBeNull();
  });

  it('returned: the warning alert with the reason stays first in the Approval card', async () => {
    const review = { submittedBy: 'leila', submittedAt: '2026-10-20T07:50:00.000Z', returnedBy: 'reza', returnedAt: '2026-10-20T09:00:00.000Z', returnReason: 'Use the approved rate' };
    stubPlanWorld({ plan: plan(V2_DRAFT, { review }), versions: [V1, V2_DRAFT] });
    actAs('production_engineer', 'leila');
    openPlanPage();
    const returned = await screen.findByTestId('plan-returned');
    await waitFor(() => expect(returned.textContent).toContain('Returned by Reza'));
    expect(returned.textContent).toContain('Use the approved rate');
    expect(within(card('Approval')).queryByText('Draft: not submitted yet.')).toBeNull();
  });
});
