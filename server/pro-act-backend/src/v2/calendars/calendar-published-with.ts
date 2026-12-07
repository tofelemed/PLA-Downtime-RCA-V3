/**
 * The `republish_reason` the deleted daily-calendar switch wrote on the calendar versions a day-grain loss accounting
 * approval published (P4 4.8, A27). Stored versions keep it, so it is still read: a code, never a person's reason.
 */
export const LEGACY_DAILY_CALENDAR_REASON = 'loss_accounting daily calendar';

/** What decides how a stored calendar version was published. */
export interface PublishedCalendarRef {
  id: string;
  unitId: string | null;
  republishReason: string | null;
  publishedAt: Date | null;
}

/** An approved loss accounting policy version. */
export interface ApprovedPolicyRef {
  version: number;
  /** null = every unit of the tenant */
  unitId: string | null;
  approvedAt: Date;
}

/** Whether the version is a daily calendar a day-grain loss accounting approval published (its stored marker). */
export const isDailyCalendar = (
  row: Pick<PublishedCalendarRef, 'republishReason' | 'publishedAt'>,
): boolean =>
  row.republishReason === LEGACY_DAILY_CALENDAR_REASON &&
  row.publishedAt !== null;

/**
 * The reason a person gave when publishing the version again (owner D27, UI review 52.2); null when none was given.
 * The daily calendar's marker is a code, never a reason.
 */
export function publishedAgainReason(
  republishReason: string | null,
): string | null {
  const reason = republishReason?.trim() ?? '';
  if (!reason || republishReason === LEGACY_DAILY_CALENDAR_REASON) return null;
  return reason;
}

/**
 * The loss accounting policy version whose approval published each daily calendar (owner D27, UI review 52.2). The
 * daily calendar is published inside that approval's transaction, right after the policy is marked approved, so it is
 * the latest approval at or before the publication of a policy for the calendar's unit or for every unit.
 */
export function publishingPolicyVersions(
  calendars: readonly PublishedCalendarRef[],
  policies: readonly ApprovedPolicyRef[],
): Map<string, number> {
  const versions = new Map<string, number>();
  for (const calendar of calendars) {
    if (!isDailyCalendar(calendar) || !calendar.publishedAt) continue;
    const published = calendar.publishedAt.getTime();
    const publisher = policies
      .filter((p) => p.unitId === null || p.unitId === calendar.unitId)
      .filter((p) => p.approvedAt.getTime() <= published)
      .reduce<ApprovedPolicyRef | null>(
        (latest, p) =>
          !latest || p.approvedAt.getTime() > latest.approvedAt.getTime()
            ? p
            : latest,
        null,
      );
    if (publisher) versions.set(calendar.id, publisher.version);
  }
  return versions;
}
