import type { UserView } from '@/api/v2/types/administration';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { roleLabel, roleListLabel } from '@/features/ux-kit/labels';
import { FromPlantBadge } from './from-plant-badge';
import { UserStatusBadge } from './user-status-badge';

/** Where a user belongs: its plant, else its organization, else "All plants" (super administrators). */
export function placeOf(user: UserView): string {
  return user.tenantName ?? user.organizationName ?? 'All plants';
}

/**
 * The roles that decide what the user sees in the acting plant (QA audit 2026-10-19), not the legacy
 * sign-in role ("Analyst"); a server without `plantRoles` falls back to the legacy role.
 */
export function plantRolesText(user: UserView): string {
  return user.plantRoles ? roleListLabel(user.plantRoles) : roleLabel(user.role);
}

/** The name, with the "From <home plant>" badge of a user granted in from another plant. */
const nameCell = (user: UserView) => (
  <span className="flex flex-wrap items-center gap-2">
    {user.name}
    <FromPlantBadge user={user} />
  </span>
);

/** One user as stacked lines on a phone: the name with its badge; the e-mail; the plant roles; the status when shown (ruling 6). */
function stackedColumn(showStatus: boolean): DataTableColumn<UserView> {
  return {
    id: 'user',
    header: 'User',
    cell: (user) => (
      <StackedCell
        testId="user-stacked-row"
        lines={[
          { parts: [user.name], badge: <FromPlantBadge user={user} /> },
          { parts: [user.email], tone: 'muted' },
          { parts: [plantRolesText(user)] },
          { parts: [], badge: showStatus ? <UserStatusBadge isActive={user.isActive} /> : undefined },
        ]}
      />
    ),
  };
}

const statusColumn: DataTableColumn<UserView> = { id: 'status', header: 'Status', cell: (user) => <UserStatusBadge isActive={user.isActive} />, nowrap: true };

export interface UserColumnsOptions {
  wide: boolean;
  /**
   * the Status column and the phone row's badge: only while the band lists active and deactivated users; with one
   * status chosen the band states it once (UI review 60.2)
   */
  showStatus: boolean;
}

/**
 * Columns of the users table (owner 14 Dec 2026, one value per cell): from 640 px Name (with the "From <home plant>"
 * badge) · E-mail · Plant roles · Status (only while both statuses are listed); the whole row opens the user. Below
 * 640 px one stacked column with every fact.
 */
export function userColumns({ wide, showStatus }: UserColumnsOptions): ReadonlyArray<DataTableColumn<UserView>> {
  if (!wide) return [stackedColumn(showStatus)];
  return [
    { id: 'name', header: 'Name', cell: nameCell },
    { id: 'email', header: 'E-mail', cell: (user) => user.email },
    { id: 'role', header: 'Plant roles', cell: plantRolesText },
    ...(showStatus ? [statusColumn] : []),
  ];
}
