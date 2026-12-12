import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { ActionIcon } from '@/lib/icons';

/**
 * The Profiles card head (page 53 rulings 4, P8): "Import rates" (outline, profile approvers), "New profile" (primary,
 * profile writers) or the Read-only hint; the links carry this address (`?back=`). Each other card holds its own add.
 */
export function ProfileActions() {
  const { canWriteProfiles, canApproveProfiles } = useCapabilities();
  const here = useCurrentAddress();
  return (
    <>
      {canApproveProfiles && (
        <Button asChild size="sm" variant="outline" className="whitespace-nowrap" data-testid="rate-import">
          <Link to={withReturnTo('/planning/profiles/import', here)}>
            <ActionIcon.import className="h-4 w-4" aria-hidden="true" />
            Import rates
          </Link>
        </Button>
      )}
      {canWriteProfiles && (
        <Button asChild size="sm" className="whitespace-nowrap" data-testid="profile-new">
          <Link to={withReturnTo('/planning/profiles/new', here)}>
            <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
            New profile
          </Link>
        </Button>
      )}
      <ReadOnlyHint />
    </>
  );
}
