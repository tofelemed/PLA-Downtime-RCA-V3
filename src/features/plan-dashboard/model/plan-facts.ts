import type { PlanVersionView } from '@/api/v2/types/plans';
import { BASIS_SHORT_LABELS, labelOf } from '@/features/ux-kit/labels';
import { formatShortDateTime, isoDateToJalali, type CalendarDisplayOptions, type CalendarSystem } from '@/lib/dates';

/** The plan window on the plant clock, with the year at both ends: "17 Oct 2026 06:00 – 18 Oct 2026 06:00" (ruling 20). */
export function planWindowText(from: string, to: string, timeZone: string, pref: CalendarDisplayOptions): string {
  const opts = { timeZone, ...pref };
  return `${formatShortDateTime(from, opts, true)} – ${formatShortDateTime(to, opts, true)}`;
}

/** The foot strip: the window, the basis and the header target in the profile unit, the plan form's words ("—" without one; UI review 9.12). */
export function planFootSummary(version: Pick<PlanVersionView, 'basis' | 'headerTarget'>, window: string, decimal: (value: string | null) => string): string {
  return `${window} · ${labelOf(BASIS_SHORT_LABELS, version.basis)} · header target ${decimal(version.headerTarget)} (profile unit)`;
}

const yearOf = (isoDate: string, calendar: CalendarSystem): number | null => {
  if (!isoDate) return null;
  return calendar === 'persian' ? (isoDateToJalali(isoDate)?.jy ?? null) : Number(isoDate.slice(0, 4));
};

/** The plan's inclusive plant dates fall in two years of the plant calendar: period dates then carry the year (ruling 15). */
export function planCrossesYear(bounds: { min: string; max: string }, calendar: CalendarSystem): boolean {
  const first = yearOf(bounds.min, calendar);
  const last = yearOf(bounds.max, calendar);
  return first !== null && last !== null && first !== last;
}
