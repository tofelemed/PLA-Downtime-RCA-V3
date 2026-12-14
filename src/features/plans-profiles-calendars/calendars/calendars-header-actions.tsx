import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { ActionIcon } from '@/lib/icons';
import { useUnitParam } from '../hooks/use-unit-param';

/**
 * The Calendar versions card's action (owner 14 Dec 2026: at the right end of its head): "New calendar version" of the
 * chosen calendar (site or the unit in `?unitId=`) for calendar writers. The link carries this address (`?back=`).
 */
export function CalendarsHeaderActions() {
  const { canWriteCalendars } = useCapabilities();
  const [unitId] = useUnitParam();
  const here = useCurrentAddress();
  if (!canWriteCalendars) return null;
  return (
    <Button asChild size="sm" className="whitespace-nowrap" data-testid="calendar-new">
      <Link to={withReturnTo(`/planning/calendars/new${unitId ? `?unitId=${unitId}` : ''}`, here)}>
        <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
        New calendar version
      </Link>
    </Button>
  );
}
