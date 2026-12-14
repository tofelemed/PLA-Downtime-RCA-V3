/** One changed field of an entry: the stored value before and after the change, as recorded. */
export interface DetailChange {
  field: string;
  label: string;
  before: unknown;
  after: unknown;
}

/** Another recorded fact of an entry (the client's address, its browser, a note), as recorded. */
export interface DetailFact {
  key: string;
  label: string;
  value: unknown;
}

export interface EntryDetails {
  changes: DetailChange[];
  facts: DetailFact[];
}

const NONE: EntryDetails = { changes: [], facts: [] };

/** Keys the entry already shows elsewhere: the summary (`message`) and the change itself. */
const SHOWN_KEYS = new Set(['message', 'changes', 'before', 'after']);

/** Field names a reader knows by another word. */
const KNOWN_LABELS: Readonly<Record<string, string>> = { ipAddress: 'IP address', userAgent: 'Browser', userName: 'Recorded user name' };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** `weekStart` → "Week start", `logo_url` → "Logo url": a stored field name in words. */
export function fieldLabel(key: string): string {
  if (KNOWN_LABELS[key]) return KNOWN_LABELS[key];
  const words = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

/** `{ changes: { field: { from, to } } }` (settings changes, `recordChange` on the server). */
function changesOf(changes: unknown): DetailChange[] {
  if (!isRecord(changes)) return [];
  return Object.entries(changes).map(([field, change]) => {
    const pair = isRecord(change) ? change : {};
    return { field, label: fieldLabel(field), before: pair.from ?? null, after: pair.to ?? null };
  });
}

/** `{ before: {…}, after: {…} }`: every field either side names, in the order first seen. */
function beforeAfterOf(before: unknown, after: unknown): DetailChange[] {
  const was = isRecord(before) ? before : {};
  const now = isRecord(after) ? after : {};
  const fields = [...new Set([...Object.keys(was), ...Object.keys(now)])];
  return fields.map((field) => ({ field, label: fieldLabel(field), before: was[field] ?? null, after: now[field] ?? null }));
}

/**
 * The structured part of an entry's details (the server sends them as stored, JSON pretty-printed): the change as
 * field / before / after rows and every other recorded fact (the recorded user name only where it differs from the
 * actor shown). Free text and unreadable details give nothing here; the summary shows their words. Nothing is counted.
 */
export function entryDetailsOf(details: string | null | undefined, actorName: string | null = null): EntryDetails {
  if (!details) return NONE;
  let parsed: unknown;
  try {
    parsed = JSON.parse(details);
  } catch {
    return NONE;
  }
  if (!isRecord(parsed)) return NONE;
  const changes = [...changesOf(parsed.changes), ...('before' in parsed || 'after' in parsed ? beforeAfterOf(parsed.before, parsed.after) : [])];
  const facts = Object.entries(parsed)
    .filter(([key, value]) => !SHOWN_KEYS.has(key) && value !== undefined && !(key === 'userName' && value === actorName))
    .map(([key, value]) => ({ key, label: fieldLabel(key), value }));
  return { changes, facts };
}

/** A recorded value as text: nothing → '', words and numbers as they are, anything else as compact JSON. */
export function detailText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

/** An inline image (`data:image/…`): shown as a picture, not as its text. */
export const isInlineImage = (value: unknown): value is string => typeof value === 'string' && value.startsWith('data:image/');
