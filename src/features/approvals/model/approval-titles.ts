import type { ApprovalItem } from '@/api/v2/types/approvals';
import { formatShortDate, type CalendarDisplayOptions } from '@/lib/dates';

/** The plant's calendar and digits, and whether a plant day carries its year (outside the current plant year). */
export interface TitleDates extends CalendarDisplayOptions {
  withYear: (day: string) => boolean;
}

const LEADING_DAY = /^(\d{4}-\d{2}-\d{2})(.*)$/s;
const TRAILING_SEPARATOR = /\s*·\s*$/;

/** Kinds whose record is a period revision ("Revision 2"), not a version. */
const REVISION_KINDS: ReadonlySet<string> = new Set(['period-review', 'finance-posting']);

/**
 * A server title as the page shows it (page 41 ruling 9): a leading production day in the short plant form
 * ("17 Oct · restatement 2", the year outside the current plant year), no trailing separator ("2026-10-29 · " →
 * "29 Oct") and a capital first letter ("alternate route" → "Alternate route"). Only the server's text is formatted.
 */
export function approvalTitleText(title: string, dates: TitleDates): string {
  const trimmed = title.replace(TRAILING_SEPARATOR, '').trim();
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
