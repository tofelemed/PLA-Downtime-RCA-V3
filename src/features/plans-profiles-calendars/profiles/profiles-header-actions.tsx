import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { ActionIcon } from '@/lib/icons';

/**
 * The Profiles card's own buttons at the right end of its head (owner 14 Dec 2026): "Import rates" (grey, profile
 * approvers) and "New profile" (primary, profile writers); the links carry this address (`?back=`). The page header
 * holds the Read-only note.
 */
export function ProfileActions() {
  const { canWriteProfiles, canApproveProfiles } = useCapabilities();
  const here = useCurrentAddress();
  return (
    <>
      {canApproveProfiles && (
        <Button asChild size="sm" variant="secondary" className="whitespace-nowrap" data-testid="rate-import">
          <Link to={withReturnTo('/planning/profiles/import', here)}>
            <ActionIcon.import aria-hidden="true" />
            Import rates
          </Link>
        </Button>
      )}
      {canWriteProfiles && (
        <Button asChild size="sm" className="whitespace-nowrap" data-testid="profile-new">
          <Link to={withReturnTo('/planning/profiles/new', here)}>
            <ActionIcon.add aria-hidden="true" />
            New profile
          </Link>
        </Button>
      )}
    </>
  );
}
