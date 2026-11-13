import type { MonthCloseView } from '@/api/v2/types/month-close';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';

const LISTED = 10;

/**
 * Scheduled shifts an approved plan covers that have no period yet: they block the close, so every reader sees them
 * in Prerequisites (page 37 ruling 9). The first ten, then "and n more".
 */
export function MissingPeriodsNote({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const { missingPeriodCount: count, missingPeriods: list } = view.prerequisites;
  if (count === 0) return null;
  const shown = list.slice(0, LISTED);
  const more = count - shown.length;
  return (
    <WarningNote as="div" lead="Expected periods missing:" testId="close-missing-periods">
      <span>
        {count} expected {count === 1 ? 'period does' : 'periods do'} not exist yet:
      </span>
      <ul className="list-disc ps-5">
        {shown.map((m) => (
          <li key={`${m.unitId}-${m.utcStart}`}>
            <span>{m.unitName ?? 'Unit'} · {formatShortDate(m.localDate, pref, false)} · shift {m.shiftName}</span>
          </li>
        ))}
        {more > 0 && <li>and {more} more</li>}
      </ul>
    </WarningNote>
  );
}
