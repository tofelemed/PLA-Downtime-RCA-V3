import type { UserView } from '@/api/v2/types/administration';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { roleLabel, roleListLabel } from '@/features/ux-kit/labels';
import { UiIcon } from '@/lib/icons';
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

/** The name with its badge on line 1, the e-mail muted on line 2. */
const nameCell = (user: UserView) => (
  <div className="min-w-0">
    <p className="flex flex-wrap items-center gap-2 font-medium">
      {user.name}
      <FromPlantBadge user={user} />
    </p>
    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
  </div>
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
          { parts: [user.name], badge: <FromPlantBadge user={user} />, tone: 'strong' },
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
 * Columns of the users table (page 60 ruling 6). From 640 px: Name (name and badge, e-mail) · Plant roles · Status ·
 * open; no plant column (cleanup 25 Oct 2026), a user from another plant carries the "From <home plant>" badge. Below
 * 640 px one stacked column with every fact.
 */
export function userColumns({ wide, showStatus }: UserColumnsOptions): ReadonlyArray<DataTableColumn<UserView>> {
  if (!wide) return [stackedColumn(showStatus)];
  return [
    { id: 'name', header: 'Name', cell: nameCell },
    { id: 'role', header: 'Plant roles', cell: plantRolesText },
    ...(showStatus ? [statusColumn] : []),
    {
      id: 'open',
      header: <span className="sr-only">Open</span>,
      headerLabel: 'Open',
      cell: () => <UiIcon.next aria-hidden="true" className="h-4 w-4 text-muted-foreground" />,
      width: '2.5rem',
    },
  ];
}
