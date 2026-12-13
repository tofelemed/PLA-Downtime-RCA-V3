import type { ApprovalItem } from '@/api/v2/types/approvals';
import { periodName } from '@/features/ux-kit/labels';
import { formatShortDate, type CalendarDisplayOptions } from '@/lib/dates';

/** The plant's calendar and digits, and whether a plant day carries its year (outside the current plant year). */
export interface TitleDates extends CalendarDisplayOptions {
  withYear: (day: string) => boolean;
}

const LEADING_DAY = /^(\d{4}-\d{2}-\d{2})(.*)$/s;
const TRAILING_SEPARATOR = /\s*·\s*$/;

/** Kinds whose server title is the period in words (`PERIOD_WORDS`: "2026-11-08 · Shift Night", a whole day its date alone). */
const PERIOD_TITLE_KINDS: ReadonlySet<string> = new Set(['period-review', 'change-proposal']);
const PERIOD_WORDS = /^(\d{4}-\d{2}-\d{2})(?:\s*·\s*(.+))?$/s;
const SHIFT_PREFIX = /^Shift\s+/i;

/** The server's period words as the shared period name (owner P02 D14), or null when the title is not in that form. */
function periodTitleText(title: string, dates: TitleDates): string | null {
  const match = PERIOD_WORDS.exec(title);
  if (!match) return null;
  const shiftName = match[2] ? match[2].trim().replace(SHIFT_PREFIX, '') : null;
  return periodName({ localDate: match[1], shiftName }, (day) => formatShortDate(day, dates, dates.withYear(day)));
}

/** Kinds whose record is a period revision ("Revision 2"), not a version. */
const REVISION_KINDS: ReadonlySet<string> = new Set(['period-review', 'finance-posting']);

/**
 * A server title as the page shows it (page 41 ruling 9): a leading production day in the short plant form
 * ("17 Oct · restatement 2", the year outside the current plant year), no trailing separator ("2026-10-29 · " →
 * "29 Oct") and a capital first letter ("alternate route" → "Alternate route"). Only the server's text is formatted.
 * With the record's `kind`, a period's title is the shared period name ("8 Nov · Night shift", "28 Oct"; owner P02 D14).
 */
export function approvalTitleText(title: string, dates: TitleDates, kind?: string): string {
  const trimmed = title.replace(TRAILING_SEPARATOR, '').trim();
  const period = kind && PERIOD_TITLE_KINDS.has(kind) ? periodTitleText(trimmed, dates) : null;
  if (period) return period;
  const match = LEADING_DAY.exec(trimmed);
  const text = match ? `${formatShortDate(match[1], dates, dates.withYear(match[1]))}${match[2]}` : trimmed;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The record's number as label and value ("Version", "1"; "Revision", "2" for a period revision); null without one. */
export function approvalRecordFact(item: Pick<ApprovalItem, 'kind' | 'version'>): { label: string; value: string } | null {
  if (item.version == null) return null;
  return { label: REVISION_KINDS.has(item.kind) ? 'Revision' : 'Version', value: String(item.version) };
}

/** "Version 1", or "Revision 2" for a period revision; null when the record has no number. */
export function approvalRecordLine(item: Pick<ApprovalItem, 'kind' | 'version'>): string | null {
  const fact = approvalRecordFact(item);
  return fact ? `${fact.label} ${fact.value}` : null;
}
