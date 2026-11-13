import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

/** A flat exit at the Event Hub band's far end to the RCA trigger policy, only for roles that may edit it (E-L2; page 29 ruling 2). */
export function RcaTriggerSettingsLink() {
  const { canManageRcaPolicies } = useCapabilities();
  if (!canManageRcaPolicies) return null;
  return (
    <Link to="/events/rca-triggers" className="text-sm font-medium text-primary hover:underline" data-testid="rca-trigger-settings">
      RCA trigger settings
      <ExitGlyph />
    </Link>
  );
}
