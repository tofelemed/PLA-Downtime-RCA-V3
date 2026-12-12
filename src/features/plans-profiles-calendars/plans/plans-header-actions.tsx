import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { ActionIcon } from '@/lib/icons';

/**
 * The Plan list card's head (page 33 ruling 5): "New plan" for roles that write plans — handing the list as left, so the
 * form's Cancel returns to it (page 35 ruling 14) — and the Read-only note for viewers.
 */
export function PlansHeaderActions() {
  const { canWritePlans } = useCapabilities();
  const here = useCurrentAddress();
  return (
    <>
      <ReadOnlyHint />
      {canWritePlans && (
        <Button asChild size="sm" data-testid="plan-new">
          <Link to={withReturnTo('/planning/plans/new', here)}>
            <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
            New plan
          </Link>
        </Button>
      )}
    </>
  );
}
