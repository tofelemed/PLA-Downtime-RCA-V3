import { describe, expect, it } from 'vitest';
import type { UserView } from '@/api/v2/types/administration';
import { plantRolesText, userColumns } from './user-columns';

const base = { role: 'Analyst' } as UserView;

describe('users list: plant roles, not the legacy role (QA audit 2026-10-19)', () => {
  it('shows the plant grants', () => {
    expect(plantRolesText({ ...base, plantRoles: ['finance_approver'] })).toBe('Finance approver');
    expect(plantRolesText({ ...base, plantRoles: ['quality_approver', 'production_engineer'] })).toBe('Quality / Lab approver, Production engineer');
  });

  it('says "—" when the user holds no role here, and falls back to the legacy role for an older server', () => {
    expect(plantRolesText({ ...base, plantRoles: [] })).toBe('—');
    expect(plantRolesText(base)).toBe('Analyst');
  });

  it('one value per cell from 640 px: Name · E-mail · Plant roles · Status, no open column; one stacked column below (owner 14 Dec 2026)', () => {
    expect(userColumns({ wide: true, showStatus: true }).map((column) => column.id)).toEqual(['name', 'email', 'role', 'status']);
    expect(userColumns({ wide: false, showStatus: true }).map((column) => column.id)).toEqual(['user']);
  });

  it('no Status column while the filter names one status (UI review 60.2)', () => {
    expect(userColumns({ wide: true, showStatus: false }).map((column) => column.id)).toEqual(['name', 'email', 'role']);
  });
});
