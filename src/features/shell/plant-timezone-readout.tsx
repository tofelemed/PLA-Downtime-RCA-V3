import { IconButton } from '@/features/ux-kit/icon-button';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { zonedParts } from '@/lib/dates/zoned-parts';
import { StatusIcon } from '@/lib/icons';

/** "UTC+03:30" for the zone at `at` (DST-safe: the offset is the zone's at that instant). */
function formatUtcOffset(timeZone: string, at: Date): string {
  return `UTC${zonedParts(at, timeZone).offset}`;
}

const UTC_FALLBACK = 'Plant time zone unknown — times in UTC';

/**
 * The plant timezone and its current UTC offset; a labelled warning when the zone is unknown (UTC fallback);
 * nothing while the plant clock is still loading. Below 768 px the readout hides, but the warning stays as its glyph,
 * named by the sentence and showing it on hover and focus (UI review 0.3, design §9 "Partial").
 */
export function PlantTimezoneReadout() {
  const { timezone, source, loading } = usePlantTimezone();
  if (loading) return null;
  if (source === 'utc-fallback') {
    return (
      <>
        <span role="status" className="hidden items-center gap-1 whitespace-nowrap text-xs text-warning md:inline-flex">
          <StatusIcon.warning aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          {UTC_FALLBACK}
        </span>
        <IconButton icon={StatusIcon.warning} label={UTC_FALLBACK} className="shrink-0 text-warning hover:text-warning md:hidden" />
      </>
    );
  }
  return (
    <span className="hidden whitespace-nowrap text-xs text-muted-foreground md:inline">
      {`${timezone} · ${formatUtcOffset(timezone, new Date())}`}
    </span>
  );
}
