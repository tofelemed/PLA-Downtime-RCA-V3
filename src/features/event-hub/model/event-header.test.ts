import { describe, expect, it } from 'vitest';
import type { EventRevisionView } from '@/api/v2/types/events';
import { eventParentOf, periodsText, revisionText } from './event-header';
import { latestRevisionNumber } from './source-facts';

const revision = (number: number) => ({ revision: number }) as EventRevisionView;

describe('event revision number (owner finding: header "revision 7", History 1–6; page 30 ruling 7)', () => {
  it('shows the newest revision of the history, not the record version counter', () => {
    const revisions = [revision(1), revision(6), revision(3)];
    expect(revisionText(latestRevisionNumber(revisions))).toBe('Revision 6');
  });

  it('shows nothing while the history is not loaded', () => {
    expect(latestRevisionNumber([])).toBeNull();
    expect(revisionText(null)).toBeNull();
  });
});

describe('event page header (owner 13 Dec 2026)', () => {
  it('the parent link names the events list "Events" and keeps any other opener', () => {
    expect(eventParentOf({ to: '/events?kinds=downtime', label: 'Event Hub' })).toEqual({ to: '/events?kinds=downtime', label: 'Events' });
    expect(eventParentOf({ to: '/downtime/stops?units=u1', label: 'Stops & timeline' })).toEqual({ to: '/downtime/stops?units=u1', label: 'Stops & timeline' });
  });

  it('the periods label counts the periods the event touches', () => {
    expect(periodsText(0, false)).toBe('No period');
    expect(periodsText(1, false)).toBe('1 period');
    expect(periodsText(2, false)).toBe('2 periods');
    expect(periodsText(20, true)).toBe('20+ periods');
  });
});
