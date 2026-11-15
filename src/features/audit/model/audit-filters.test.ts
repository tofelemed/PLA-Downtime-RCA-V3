import { describe, expect, it } from 'vitest';
import { ALL } from '@/features/admin/shared/filter-select';
import { bandSummary, toAuditFilters, type AuditUrlFilters } from './audit-filters';

const VALUES: AuditUrlFilters = { from: '2026-10-14T20:30:00.000Z', to: '2026-11-14T20:30:00.000Z', q: '', action: ALL, entity: ALL, signins: '' };
const PERIOD = ['LOGIN', 'LOGOUT', 'CREATE', 'UPDATE', 'DELETE', 'ACCESS_DENIED', 'READ'];

describe('audit filters: changes first (page 63 Ask 63.2)', () => {
  it('with the switch off, asks for the period’s actions but sign-ins, sign-outs and views', () => {
    const { filters, any } = toAuditFilters(VALUES, PERIOD);
    expect(filters.actions).toEqual(['CREATE', 'UPDATE', 'DELETE', 'ACCESS_DENIED']);
    expect(any).toBe(true);
  });

  it('with the switch on, asks for every action', () => {
    expect(toAuditFilters({ ...VALUES, signins: '1' }, PERIOD).filters.actions).toBeUndefined();
  });

  it('a picked sign-in action shows whatever the switch', () => {
    expect(toAuditFilters({ ...VALUES, action: 'LOGIN' }, PERIOD).filters.actions).toEqual(['LOGIN']);
  });

  it('a period of sign-ins only asks for nothing (the page shows the empty text)', () => {
    const request = toAuditFilters(VALUES, ['LOGIN', 'READ']);
    expect(request.filters.actions).toEqual([]);
    expect(request.any).toBe(false);
  });

  it('keeps the search, the record type and the period', () => {
    expect(toAuditFilters({ ...VALUES, q: 'pump', entity: 'Task' }, PERIOD).filters).toMatchObject({ q: 'pump', entityTypes: ['Task'], from: VALUES.from, to: VALUES.to });
  });

  it('reads the band in its controls’ words', () => {
    expect(bandSummary('15 Oct – 14 Nov', 'All actions', 'All records')).toBe('15 Oct – 14 Nov · All actions · All records');
  });

  it('adds "Changes only" while sign-ins and views are left out (UI review 63.3)', () => {
    expect(bandSummary('15 Oct – 14 Nov', 'All actions', 'All records', true)).toBe('15 Oct – 14 Nov · All actions · All records · Changes only');
  });
});
