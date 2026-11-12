import { StatusIcon } from '@/lib/icons';
import type { PlantRoleSummary } from './plant-role-summary';

export interface UserDetailsProps {
  name: string;
  roles: PlantRoleSummary;
  readOnly: boolean;
  /** the roles in full (the account popover has the room); the header shows the short form with the rest in its title */
  fullRoles?: boolean;
}

/**
 * The signed-in user's name, their roles in the selected plant in plain words (QA audit 2026-10-19) and the read-only
 * badge: in the header from 1024 px, in the account popover below (UI review 0.1).
 */
export function UserDetails({ name, roles, readOnly, fullRoles = false }: UserDetailsProps) {
  return (
    <div className="min-w-0 leading-tight">
      <div className="truncate text-sm font-medium">{name}</div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <span className={fullRoles ? undefined : 'truncate'} title={roles.full} data-testid="user-plant-roles">{fullRoles ? roles.full : roles.short}</span>
        {/* a status badge carries tone, glyph and word (owner rule; skill components.md, badges) */}
        {readOnly && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-status-warning-bg px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-status-warning-fg"
            title="Every role you hold in the selected plant is read-only; changes are refused by the server"
          >
            <StatusIcon.locked className="h-3 w-3 shrink-0" aria-hidden />
            Read-only
          </span>
        )}
      </div>
    </div>
  );
}
