import { describe, expect, it } from 'vitest';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { formatShortDateTime } from '@/lib/dates';
import { requestLineOf } from './request-line';

const opts = { timeZone: 'UTC' };
const outside = withYearOutside(opts, '2026-11-13T07:12:00Z');
const short = (iso: string) => formatShortDateTime(iso, opts, outside(iso));
const base = { authorId: '7a1c3e52-1b7d-4c55-9a3e-2f0c6a9d4b11', authorName: 'Charlotte Evans', createdAt: '2026-11-12T07:54:00Z', state: 'draft', requiredRoles: ['manager_approver'] };

describe('requestLineOf (page 42 ruling 6)', () => {
  it('names the requester, the creation time and the approval roles', () => {
    expect(requestLineOf(base, short)).toBe('Requested by Charlotte Evans · created 12 Nov 07:54 · to be decided by Manager (approver)');
  });

  it('a decided record names the person who decided, never the role (UI review 42.2)', () => {
    const outcome = { decision: 'approved', decidedBy: '0b5d1f3a-6c2e-4f7a-9d8b-1e2f3a4b5c6d', decidedByName: 'Jonas Weber', decidedAt: '2026-11-13T07:00:00Z', reason: null, selfDecided: false } as const;
    expect(requestLineOf({ ...base, outcome }, short)).toBe('Requested by Charlotte Evans · created 12 Nov 07:54 · decided by Jonas Weber');
    expect(requestLineOf({ ...base, outcome: { ...outcome, decidedByName: null } }, short)).toMatch(/· decided by Former user$/);
  });

  it('reads "Former user" for an id the plant no longer knows, never the id', () => {
    const line = requestLineOf({ ...base, authorName: null }, short);
    expect(line).toContain('Requested by Former user');
    expect(line).not.toContain(base.authorId);
  });

  it('reads "System" for an automatic request', () => {
    expect(requestLineOf({ ...base, authorId: null, authorName: null }, short)).toMatch(/^Requested by System · /);
  });

  it('joins several roles with " / " and carries the year outside the current plant year', () => {
    const line = requestLineOf({ ...base, createdAt: '2025-12-30T10:00:00Z', requiredRoles: ['production_accountant', 'manager_approver'] }, short);
    expect(line).toContain('created 30 Dec 2025 10:00');
    expect(line).toMatch(/to be decided by .+ \/ Manager \(approver\)$/);
  });
});
