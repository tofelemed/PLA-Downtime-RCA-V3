import { describe, expect, it } from 'vitest';
import type { MonthCloseState } from '@/api/v2/types/month-close';
import { monthCloseFixture } from '../month-close-test-fixtures';
import { progressOf } from './close-progress';

const PERSON = { id: 'p', name: 'Reza' };

function viewIn(state: MonthCloseState, extra: { required?: boolean; reviewed?: boolean; met?: boolean } = {}) {
  const view = monthCloseFixture();
  view.state = state;
  view.prerequisites = { ...view.prerequisites, met: extra.met ?? true };
  view.signOffs = { ...view.signOffs, materialityRequired: extra.required ?? false, materialityReviewedBy: extra.reviewed ? PERSON : null };
  if (state !== 'open') view.signOffs.quantitiesClosedBy = PERSON;
  return view;
}

const statuses = (view: ReturnType<typeof viewIn>) => progressOf(view).map((step) => step.status);

describe('the month close progress line (owner decision 1, 13 Dec 2026)', () => {
  it('open, prerequisites met: Close quantities is current; materiality not required', () => {
    expect(statuses(viewIn('open'))).toEqual(['done', 'current', 'not-required', 'pending', 'pending']);
  });

  it('open, prerequisites not met: the prerequisites are current and say what holds them', () => {
    const view = viewIn('open', { met: false });
    view.prerequisites.pendingCount = 2;
    const [prerequisites, quantities] = progressOf(view);
    expect([prerequisites.status, quantities.status]).toEqual(['current', 'pending']);
    expect(prerequisites.badge).toEqual({ text: 'Not met', tone: 'warning' });
  });

  it('only the month end missing reads "Month not ended"', () => {
    const view = viewIn('open', { met: false });
    view.prerequisites.monthEnded = false;
    expect(progressOf(view)[0].badge.text).toBe('Month not ended');
  });

  it('quantities closed with a required review: Materiality current, Finance waits', () => {
    expect(statuses(viewIn('quantities_closed', { required: true }))).toEqual(['done', 'done', 'current', 'pending', 'pending']);
    expect(statuses(viewIn('quantities_closed', { required: true, reviewed: true }))).toEqual(['done', 'done', 'done', 'current', 'pending']);
  });

  it('finance signed off: Locked is current; locked: every step done or not required', () => {
    expect(statuses(viewIn('finance_signed_off'))).toEqual(['done', 'done', 'not-required', 'done', 'current']);
    expect(statuses(viewIn('locked'))).toEqual(['done', 'done', 'not-required', 'done', 'done']);
  });

  it('a signed step names who signed; a step to come names the role that signs it', () => {
    const [, quantities, materiality, finance] = progressOf(viewIn('quantities_closed', { required: true }));
    expect(quantities.signed?.who.name).toBe('Reza');
    expect(quantities.role).toBeNull();
    expect(materiality.role).toBe('Production accountant');
    expect(finance.role).toBe('Finance approver');
    expect(finance.command).toBe('signOff');
  });
});
