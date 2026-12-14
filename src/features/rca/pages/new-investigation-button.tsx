import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';

/** Why a reader cannot open an investigation (the server's RCA writer roles). */
export const NEW_INVESTIGATION_REFUSED = 'Only reliability engineers and manager approvers open investigations.';
const REASON_ID = 'new-investigation-reason';

/**
 * "New investigation", the primary action at the far right of the RCA analysis header (owner P03 D1): it opens Start
 * investigation for RCA writers; for other readers it is disabled and gives the reason on hover.
 */
export function NewInvestigationButton() {
  const { canWriteRca } = useCapabilities();
  if (!canWriteRca) {
    return (
      <>
        <Button type="button" disabled aria-describedby={REASON_ID} data-testid="new-case">
          New investigation
        </Button>
        <DisabledReason id={REASON_ID} reason={NEW_INVESTIGATION_REFUSED} />
      </>
    );
  }
  return (
    <Button asChild data-testid="new-case">
      <Link to="/rca/new">New investigation</Link>
    </Button>
  );
}
