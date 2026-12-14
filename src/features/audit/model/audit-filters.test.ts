import { describe, expect, it } from 'vitest';
import { ALL } from '@/features/admin/shared/filter-select';
import { changesOnly, toAuditFilters, type AuditUrlFilters } from './audit-filters';

const VALUES: AuditUrlFilters = { q: '', user: ALL, action: ALL, entity: ALL, signins: '' };
const WINDOW = { from: '2026-10-14T20:30:00.000Z', to: '2026-11-14T20:30:00.000Z' };
const PERIOD = ['LOGIN', 'LOGOUT', 'CREATE', 'UPDATE', 'DELETE', 'ACCESS_DENIED', 'READ'];

describe('audit filters: changes first (page 63 Ask 63.2)', () => {
  it('with the switch off, asks for the period’s actions but sign-ins, sign-outs and views', () => {
    const { filters, any } = toAuditFilters(VALUES, PERIOD, WINDOW);
    expect(filters.actions).toEqual(['CREATE', 'UPDATE', 'DELETE', 'ACCESS_DENIED']);
    expect(any).toBe(true);
  });

  it('with the switch on, asks for every action', () => {
    expect(toAuditFilters({ ...VALUES, signins: '1' }, PERIOD, WINDOW).filters.actions).toBeUndefined();
  });

  it('a picked sign-in action shows whatever the switch', () => {
    expect(toAuditFilters({ ...VALUES, action: 'LOGIN' }, PERIOD, WINDOW).filters.actions).toEqual(['LOGIN']);
  });

  it('a period of sign-ins only asks for nothing (the page shows the empty text)', () => {
    const request = toAuditFilters(VALUES, ['LOGIN', 'READ'], WINDOW);
    expect(request.filters.actions).toEqual([]);
    expect(request.any).toBe(false);
  });

  it('keeps the search, the record type and the window; no user asked for by default', () => {
    const { filters } = toAuditFilters({ ...VALUES, q: 'pump', entity: 'Task' }, PERIOD, WINDOW);
    expect(filters).toMatchObject({ q: 'pump', entityTypes: ['Task'], from: WINDOW.from, to: WINDOW.to });
    expect(filters.userIds).toBeUndefined();
  });

  it('a picked user asks for that actor’s entries only (owner 14 Dec 2026)', () => {
    expect(toAuditFilters({ ...VALUES, user: 'reza' }, PERIOD, WINDOW).filters.userIds).toEqual(['reza']);
  });

  it('changes only while the switch is off and no action is picked (UI review 63.3)', () => {
    expect(changesOnly(VALUES)).toBe(true);
    expect(changesOnly({ ...VALUES, signins: '1' })).toBe(false);
    expect(changesOnly({ ...VALUES, action: 'LOGIN' })).toBe(false);
  });
});
