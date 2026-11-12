import { useAuth } from '@/contexts/AuthContext';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { IconButton } from '@/features/ux-kit/icon-button';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon, EntityIcon } from '@/lib/icons';
import { AccountPopover } from './account-popover';
import { plantRoleSummary } from './plant-role-summary';
import { UserDetails } from './user-details';

/** From 1024 px the user's details sit in the header; below, they open from the account button (UI review 0.1). */
const DETAILS_SHOWN = '(min-width: 1024px)';
/** Below 640 px Sign out moves into the account popover (UI review 0.1, 0.2). */
const SIGN_OUT_SHOWN = '(min-width: 640px)';

/**
 * Signed-in user, their roles in the selected plant in plain words (QA audit 2026-10-19), the read-only hint and the
 * sign-out button (kept as the last button of the header: e2e helpers and screen-reader users find it there). Below
 * 1024 px the details open from an "Account: <name>" button; below 640 px Sign out is inside it too.
 */
export function UserBadge() {
  const { session, logout } = useAuth();
  const { isReadOnly, roles } = useCapabilities();
  const detailsShown = useMediaQuery(DETAILS_SHOWN, true);
  const signOutShown = useMediaQuery(SIGN_OUT_SHOWN, true);
  if (!session) return null;
  const plantRoles = plantRoleSummary(roles, session.user.role);
  const signOut = () => void logout();
  return (
    <div className="flex items-center gap-2">
      {detailsShown ? (
        <>
          <span title={`${session.user.name} · ${plantRoles.full}`}>
            <EntityIcon.user className="h-5 w-5 text-muted-foreground" aria-hidden />
          </span>
          <UserDetails name={session.user.name} roles={plantRoles} readOnly={isReadOnly} />
        </>
      ) : (
        <AccountPopover name={session.user.name} roles={plantRoles} readOnly={isReadOnly} onSignOut={signOutShown ? undefined : signOut} />
      )}
      {signOutShown && <IconButton icon={ActionIcon.signOut} label="Sign out" onClick={signOut} />}
    </div>
  );
}
