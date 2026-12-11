import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useOwnCalendarUnits } from '@/api/v2/queries/calendars';
import { InlineError } from '@/features/ux-kit/errors';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';

export interface OwnCalendarLineProps {
  siteId: string | null;
  unitName: (id: string) => string;
}

/** The list address with the unit's own calendar chosen (`?unitId=`), the rest of the address kept. */
function unitHref(location: { pathname: string; search: string }, unitId: string): string {
  const params = new URLSearchParams(location.search);
  params.set('unitId', unitId);
  return `${location.pathname}?${params.toString()}`;
}

/**
 * The site calendar's head line (page 52 Ask 52.2): the units that run on their own calendar today, each opening its
 * calendar, or "Every unit uses the site calendar."; nothing while the answer loads, and the shared inline error with
 * Retry when the read failed, so a failure never reads like a plant without own calendars (UI review 52.7). Before the
 * plant has a published site calendar no production day can be named (`asOfDate` null, Task 1.4): a neutral line.
 */
export function OwnCalendarLine({ siteId, unitName }: OwnCalendarLineProps) {
  const location = useLocation();
  const words = useSiteWords();
  const own = useOwnCalendarUnits(siteId);
  const unitIds = own.data?.unitIds;
  if (own.isError) {
    return (
      <p data-testid="own-calendar-line">
        <InlineError title="The units on their own calendar could not be loaded." error={own.error} onRetry={() => void own.refetch()} />
      </p>
    );
  }
  if (!own.data || !unitIds) return null;
  if (own.data.asOfDate === null) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="own-calendar-line">
        {words('No site calendar is published yet.')}
      </p>
    );
  }
  if (unitIds.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="own-calendar-line">
        {words('Every unit uses the site calendar.')}
      </p>
    );
  }
  return (
    <p className="text-sm text-muted-foreground" data-testid="own-calendar-line">
      Own calendar:{' '}
      {unitIds.map((unitId, index) => (
        <Fragment key={unitId}>
          {index > 0 && ' · '}
          <Link to={unitHref(location, unitId)} className="font-medium text-primary hover:underline">
            {unitName(unitId)}
            <ExitGlyph />
          </Link>
        </Fragment>
      ))}
    </p>
  );
}
