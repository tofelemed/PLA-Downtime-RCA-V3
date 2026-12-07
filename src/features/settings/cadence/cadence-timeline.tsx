import { useCalendarPreference } from '@/lib/dates';
import { timelineText, type CadenceSegment } from './cadence-model';

/** The approved stretch that applies today, as the server marks it (A32), in words. */
function inForceText(segments: readonly CadenceSegment[]): string | null {
  const current = segments.find((segment) => segment.inForce);
  return current ? `Today: per ${current.grain}` : null;
}

/**
 * A unit's PLA cadence on one line, "Per shift from 1 Nov 2026 · per day 4 Nov 2026 · per shift from 5 Nov 2026", and
 * the stretch that applies today. Open proposals are listed with their decisions, not here.
 */
export function CadenceTimeline({ segments }: { segments: readonly CadenceSegment[] }) {
  const pref = useCalendarPreference();
  const today = inForceText(segments);
  return (
    <p className="text-sm" data-testid="cadence-timeline">
      {timelineText(segments, pref)}
      {today && <span className="text-muted-foreground"> ({today})</span>}
    </p>
  );
}
