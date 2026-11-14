import { describe, expect, it } from 'vitest';
import { ALL } from '@/features/admin/shared/filter-select';
import { bandSummary, ROLE_FILTER_OPTIONS, STATUS_OPTIONS, toFilters, USERS_DEFAULTS } from './users-list-filters';

describe('users list filters (page 60 ruling 3, Ask 60.2)', () => {
  it('sends the plant role, the search and the status as the server filters them', () => {
    expect(toFilters(USERS_DEFAULTS)).toEqual({ q: undefined, plantRoles: undefined, isActive: true });
    expect(toFilters({ q: 'ar', role: 'manager_approver', status: 'inactive' })).toEqual({ q: 'ar', plantRoles: ['manager_approver'], isActive: false });
    expect(toFilters({ q: '', role: ALL, status: ALL })).toEqual({ q: undefined, plantRoles: undefined, isActive: undefined });
  });

  it('ignores a role key that is not a plant role (an old link with a sign-in type)', () => {
    expect(toFilters({ q: '', role: 'Analyst', status: 'active' }).plantRoles).toBeUndefined();
  });

  it('offers the plant roles under "All plant roles", never a sign-in type', () => {
    expect(ROLE_FILTER_OPTIONS[0]).toEqual({ value: ALL, label: 'All plant roles' });
    const labels = ROLE_FILTER_OPTIONS.map((option) => option.label);
    expect(labels).toContain('Manager (approver)');
    expect(labels).toContain('Production accountant');
    expect(labels).not.toContain('Analyst');
    expect(labels).not.toContain('Plant administrator');
  });

  it('reads the band in its controls’ words for the phone summary', () => {
    expect(bandSummary(USERS_DEFAULTS)).toBe('All plant roles · Active users');
    expect(bandSummary({ ...USERS_DEFAULTS, q: 'ar' })).toBe('All plant roles · Active users · “ar”');
    expect(bandSummary({ q: '', role: 'operator', status: ALL })).toBe('Operator · Active and deactivated');
    expect(STATUS_OPTIONS.map((option) => option.label)).toEqual(['Active users', 'Deactivated users', 'Active and deactivated']);
  });
});
