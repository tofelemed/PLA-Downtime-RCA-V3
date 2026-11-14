import type { CalendarPreviewView, CalendarWarning, ShiftInstancePreview } from '@/api/v2/types/calendars';
import { humanize } from '@/features/ux-kit/labels';

/**
 * Display helpers of the calendar preview (plan 3.4, CAL02). Nothing here derives schedule figures: the
 * instances, their offsets and durations and the scheduled total are the server's; these only label
 * offsets and match the server's warnings to the rows they are about.
 */
export const DST_CODES = new Set(['dst_gap', 'dst_repeat', 'dst_split']);

/** Minutes east of UTC → `+03:30` / `-05:00`. */
export function offsetLabel(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

const rowKey = (localDate: string, shiftName: string | null) => `${localDate}|${shiftName ?? ''}`;

/** Server warnings per (operational date, shift); a warning without a shift applies to the whole date. */
export function warningsByRow(warnings: readonly CalendarWarning[]): Map<string, CalendarWarning[]> {
  const map = new Map<string, CalendarWarning[]>();
  for (const warning of warnings) {
    const key = rowKey(warning.localDate, warning.shiftName);
    map.set(key, [...(map.get(key) ?? []), warning]);
  }
  return map;
}

export function warningsOf(map: Map<string, CalendarWarning[]>, instance: ShiftInstancePreview): CalendarWarning[] {
  return [...(map.get(rowKey(instance.localDate, instance.shiftName)) ?? []), ...(map.get(rowKey(instance.localDate, null)) ?? [])];
}

export function isDstWarning(warning: CalendarWarning): boolean {
  return DST_CODES.has(warning.code);
}

const TEXT: Record<string, string> = {
  dst_gap: 'Clock jumps forward: the missing hour contributes no time',
  dst_repeat: 'Clock falls back: the repeated hour is counted twice',
  dst_split: 'A shift boundary falls in the repeated hour: two instances with distinct offsets',
  holiday_reduced: 'Legacy reduced holiday has no working windows: original shifts retained; edit a new version to enter the hours',
  crew_conflict: 'More than one crew rotates onto this shift',
  timezone_fallback: 'The site has no valid time zone: UTC was used',
};

export function warningText(warning: CalendarWarning): string {
  return TEXT[warning.code] ?? humanize(warning.code);
}

export interface PreviewInputs {
  unitId: string;
  localFrom: string;
  localTo: string;
}

/** Why "Preview" is unavailable, the first missing input first; null when it can run (page 52 ruling 20). */
export function previewBlockedReason(inputs: PreviewInputs): string | null {
  if (!inputs.unitId) return 'Choose a unit first.';
  if (!inputs.localFrom || !inputs.localTo) return 'Enter the first and last production days.';
  return null;
}

/** Whether a UTC offset changes inside the preview (a clock change): then the table gets the offset column. */
export function offsetsDiffer(view: Pick<CalendarPreviewView, 'instances'>): boolean {
  const first = view.instances[0];
  if (!first) return false;
  return view.instances.some((i) => i.utcOffsetStart !== first.utcOffsetStart || i.utcOffsetEnd !== first.utcOffsetStart);
}

/** The one offset of a preview whose offsets never change ("+03:30"), said once in the result line; null otherwise. */
export function previewOffset(view: Pick<CalendarPreviewView, 'instances'>): string | null {
  const first = view.instances[0];
  return first && !offsetsDiffer(view) ? offsetLabel(first.utcOffsetStart) : null;
}

/**
 * The differences from what is stored, only the non-zero ones ("3 added · 1 changed"), or "No change from what is
 * stored" (brief word rule; page 52 ruling 20). The counts are the server's.
 */
export function previewChangesText(diff: CalendarPreviewView['diff'], count: (value: number) => string): string {
  const parts = [
    [diff.added.length, 'added'],
    [diff.removed.length, 'removed'],
    [diff.changed.length, 'changed'],
  ] as const;
  const shown = parts.filter(([n]) => n > 0).map(([n, word]) => `${count(n)} ${word}`);
  return shown.length > 0 ? shown.join(' · ') : 'No change from what is stored';
}
