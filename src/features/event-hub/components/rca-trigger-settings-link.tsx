import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

/**
 * A flat exit at the Event Hub band's far end to the RCA trigger policy (E-L2; page 29 ruling 2), for every role that
 * reaches the Event Hub (page 32 Ask 1, owner D21): the page opens read-only for all but manager approvers.
 */
export function RcaTriggerSettingsLink() {
  const { canViewOperations } = useCapabilities();
  if (!canViewOperations) return null;
  return (
    <Link to="/events/rca-triggers" className="text-sm font-medium text-primary hover:underline" data-testid="rca-trigger-settings">
      RCA trigger settings
      <ExitGlyph />
    </Link>
  );
}
