import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import type { MonthCloseView, PendingPeriodView } from '@/api/v2/types/month-close';
import { actAs } from '@/test/acting-user';
import { closeBlockersOf } from './model/close-blockers';
import { prerequisitesHelp } from './model/close-help';
import { periodsHelp, uncoveredHelp } from './model/close-list-help';
import { cappedMonthCloseFixture, monthCloseFixture } from './month-close-test-fixtures';
import { renderClose, stubMonthClose, viewport } from './page37-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const text = (value: unknown) => JSON.stringify(value);

const period = (extra: Partial<PendingPeriodView>): PendingPeriodView => ({
  periodId: 'p1', unitId: 'u1', unitName: 'HDPE Extruder 1', localDate: '2026-10-31', shiftName: null, workflow: 'draft', planId: 'plan-1', ...extra,
});

/** Owner D31 (15 Nov 2026): UI review 37.5 (ended days), 37.6 (a missing OT target blocks the close), 37.8 (the server's day count). */
describe('page 37 — owner D31', () => {
  let view: MonthCloseView;
  let unconfigure: () => void;
  beforeEach(() => {
    view = monthCloseFixture();
    actAs('manager_approver', 'reza');
    unconfigure = stubMonthClose(() => view, []);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('37.8: "Days not certified" is the server’s count, never days − certified days', async () => {
    view.prerequisites = { ...view.prerequisites, days: 30, certifiedDays: 30, uncertifiedDayCount: 2 };
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-count-days-value')).toHaveTextContent(/^2$/);
    expect(closeBlockersOf(view)).toContain('uncertified-days');
    view.prerequisites = { ...view.prerequisites, days: 3, certifiedDays: 1, uncertifiedDayCount: 0 };
    expect(closeBlockersOf(view)).not.toContain('uncertified-days');
  });

  it('37.8: the Days tab’s capped line and empty line follow the server’s count', async () => {
    view = cappedMonthCloseFixture();
    view.prerequisites = { ...view.prerequisites, uncertifiedDayCount: 64 };
    const capped = renderClose('?month=1405-07&section=days');
    expect(within(await screen.findByTestId('uncertified-days')).getByText('The first 50 of 64 are listed.')).toBeInTheDocument();
    capped.unmount();
    view.prerequisites = { ...view.prerequisites, uncertifiedDayCount: 0 };
    renderClose('?month=1405-07&section=days');
    expect(await screen.findByTestId('days-certified')).toHaveTextContent('Every production day is certified.');
  });

  it('37.6: a declared period without an OT target says why it holds the close, in the warning tone with its glyph', async () => {
    view.prerequisites = { ...view.prerequisites, met: false, approved: 88, pendingCount: 2, pending: [
      period({ declaredTargetMissing: true }),
      period({ periodId: 'p2', localDate: '2026-10-30', declaredTargetMissing: false }),
    ] };
    renderClose('?month=1405-07&section=periods');
    const card = await screen.findByTestId('pending-periods');
    const [, missing, stated] = within(card).getAllByRole('row');
    const badge = within(missing).getByTestId('pending-target-missing');
    expect(badge).toHaveTextContent(/^Declared target missing$/);
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(within(missing).getByText('Draft')).toBeInTheDocument();
    expect(within(stated).queryByTestId('pending-target-missing')).toBeNull();
  });

  it('37.6: phones keep the reason in the stacked row', async () => {
    vi.stubGlobal('matchMedia', viewport(390));
    view.prerequisites = { ...view.prerequisites, met: false, approved: 89, pendingCount: 1, pending: [period({ declaredTargetMissing: true })] };
    renderClose('?month=1405-07&section=periods');
    const card = await screen.findByTestId('pending-periods');
    expect(within(card).getAllByRole('columnheader')).toHaveLength(1);
    expect(within(card).getByTestId('pending-target-missing')).toHaveTextContent('Declared target missing');
  });

  it('37.6 and 37.5: the helps say a missing OT target holds the close and only ended days are counted', () => {
    const status = periodsHelp().sections[1].terms?.find((term) => term.term === 'Status');
    expect(status?.text).toContain('“Declared target missing” when OT has not stated the target of a declared period: it cannot be approved until OT does, so it holds the close');
    expect(text(prerequisitesHelp())).toContain('a missing OT target then holds its approval, and so the close.');
    expect(text(prerequisitesHelp())).toContain('Only days that have ended are counted: a day still to come cannot be missing its plan or target yet.');
    expect(text(uncoveredHelp())).toContain('The month’s production days that have ended whose periods and scheduled shifts have no approved plan or declared target. A day still to come is not listed');
    expect(text(uncoveredHelp())).not.toContain('once its calculation has the target OT stated');
  });

  it('37.5: one day left out reads in the singular', async () => {
    view.prerequisites = { ...view.prerequisites, uncoveredDayCount: 1, uncoveredDays: [{ unitId: 'u1', unitName: 'HDPE Extruder 1', localDate: '2026-10-23', shifts: 3 }] };
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-uncovered-note')).toHaveTextContent('Not in this close: 1 of the days that have ended has no approved plan or declared target, so its periods are not counted above.');
  });
});
