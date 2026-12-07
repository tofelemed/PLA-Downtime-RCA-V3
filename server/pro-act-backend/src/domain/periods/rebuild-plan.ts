import type { PeriodGrain } from '../cadence/period-grain';
import type { DesiredPeriod } from './period-builder';

/** A current production period of the unit (in the rebuild range or next to it). */
export interface CurrentPeriod {
  id: string;
  localDate: string;
  grain: PeriodGrain;
  utcStart: Date;
  utcEnd: Date;
  isExcluded: boolean;
  exclusionKind: string | null;
}

/** A bound of a rebuilt date that differs from the calendar (A19): clipped to a period that stays, or a gap. */
export interface BoundaryChange {
  localDate: string;
  kind: 'clipped' | 'gap';
  seconds: number;
}

export interface DateRebuild {
  localDate: string;
  retire: CurrentPeriod[];
  insert: DesiredPeriod[];
}

export interface RebuildPlan {
  rebuilt: DateRebuild[];
  boundaryChanges: BoundaryChange[];
}

export interface RebuildPlanInput {
  /** the dates of the range that have current periods, ascending */
  dates: readonly string[];
  /** dates kept as they are (approved revision, actuals adjustment, data hold) */
  kept: ReadonlySet<string>;
  /** the unit's current periods of the dates and of the dates next to them */
  current: readonly CurrentPeriod[];
  /** the periods the calendar and the cadence ask for on the dates */
  desired: readonly DesiredPeriod[];
}

const MS_PER_SECOND = 1000;
const keyOf = (p: {
  utcStart: Date;
  utcEnd: Date;
  grain: PeriodGrain;
  isExcluded: boolean;
  exclusionKind: string | null;
}) =>
  `${p.utcStart.toISOString()}|${p.utcEnd.toISOString()}|${p.grain}|${p.isExcluded}|${p.exclusionKind ?? ''}`;

/** Same periods by (start, end, grain, exclusion, kind; T04): the date needs no rebuild. */
function sameSet(
  current: readonly CurrentPeriod[],
  desired: readonly DesiredPeriod[],
): boolean {
  const a = current.map(keyOf).sort();
  const b = desired.map(keyOf).sort();
  return a.length === b.length && a.every((key, i) => key === b[i]);
}

/** `period` trimmed off every staying period it overlaps at its start or its end; null when nothing is left. */
function clipped(
  period: DesiredPeriod,
  staying: readonly CurrentPeriod[],
): DesiredPeriod | null {
  let start = period.utcStart.getTime();
  let end = period.utcEnd.getTime();
  for (const stay of staying) {
    const from = stay.utcStart.getTime();
    const to = stay.utcEnd.getTime();
    if (to <= start || from >= end) continue;
    if (from <= start) start = Math.max(start, to);
    else end = Math.min(end, from);
  }
  if (start >= end) return null;
  return { ...period, utcStart: new Date(start), utcEnd: new Date(end) };
}

const secondsOf = (ms: number) => ms / MS_PER_SECOND;
const span = (periods: ReadonlyArray<{ utcStart: Date; utcEnd: Date }>) => ({
  start: Math.min(...periods.map((p) => p.utcStart.getTime())),
  end: Math.max(...periods.map((p) => p.utcEnd.getTime())),
});

/** The clip and the gaps of one rebuilt date against the periods that stay next to it. */
function boundaryChangesOf(
  date: DateRebuild,
  built: readonly DesiredPeriod[],
  staying: readonly CurrentPeriod[],
): BoundaryChange[] {
  const changes: BoundaryChange[] = [];
  const wanted = date.insert.reduce(
    (sum, p) => sum + p.utcEnd.getTime() - p.utcStart.getTime(),
    0,
  );
  const kept = built.reduce(
    (sum, p) => sum + p.utcEnd.getTime() - p.utcStart.getTime(),
    0,
  );
  if (kept < wanted) {
    changes.push({
      localDate: date.localDate,
      kind: 'clipped',
      seconds: secondsOf(wanted - kept),
    });
  }
  if (date.retire.length === 0 || built.length === 0) return changes;
  const old = span(date.retire);
  const now = span(built);
  const before = staying.some((p) => p.utcEnd.getTime() === old.start);
  const after = staying.some((p) => p.utcStart.getTime() === old.end);
  const gap =
    (before ? Math.max(0, now.start - old.start) : 0) +
    (after ? Math.max(0, old.end - now.end) : 0);
  if (gap > 0) {
    changes.push({
      localDate: date.localDate,
      kind: 'gap',
      seconds: secondsOf(gap),
    });
  }
  return changes;
}

/**
 * What a rebuild changes (P4 4.5, A19): per date that is not kept, the current periods are retired and the desired
 * ones inserted unless both sets match by (start, end, grain). A desired period never overlaps a period that stays
 * (a kept or unchanged date, or a date outside the range): it is clipped to it, so a day start moved earlier cannot
 * abort the rebuild; each clip, and each gap a later start leaves next to a staying period, is listed.
 */
export function planRebuild(input: RebuildPlanInput): RebuildPlan {
  const candidates = input.dates
    .filter((date) => !input.kept.has(date))
    .map(
      (localDate): DateRebuild => ({
        localDate,
        retire: input.current.filter((p) => p.localDate === localDate),
        insert: input.desired.filter((p) => p.localDate === localDate),
      }),
    )
    .filter((date) => !sameSet(date.retire, date.insert));
  const retired = new Set(candidates.flatMap((d) => d.retire.map((p) => p.id)));
  const staying = input.current.filter((p) => !retired.has(p.id));
  const boundaryChanges: BoundaryChange[] = [];
  const rebuilt = candidates.map((date): DateRebuild => {
    const built = date.insert
      .map((period) => clipped(period, staying))
      .filter((period): period is DesiredPeriod => period !== null);
    boundaryChanges.push(...boundaryChangesOf(date, built, staying));
    return { ...date, insert: built };
  });
  return { rebuilt, boundaryChanges };
}
