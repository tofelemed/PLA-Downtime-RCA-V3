import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useOwnCalendarUnits } from '@/api/v2/queries/calendars';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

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
 * calendar, or "Every unit uses the site calendar."; nothing while the server's answer is missing or failed.
 */
export function OwnCalendarLine({ siteId, unitName }: OwnCalendarLineProps) {
  const location = useLocation();
  const own = useOwnCalendarUnits(siteId);
  const unitIds = own.data?.unitIds;
  if (!unitIds) return null;
  if (unitIds.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="own-calendar-line">
        Every unit uses the site calendar.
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
