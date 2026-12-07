import {
  CodeEntry,
  CodeMatch,
  matchCode,
} from '../../code-library/code-matching';
import {
  ReasonCodeState,
  ReasonCodeUnusable,
  reasonCodeUsableAt,
} from '../../domain/codes/reason-code-usable';

/** A reason code as the resolver sees it, with what the usability rule needs. */
export interface ReasonEntry extends CodeEntry {
  state: ReasonCodeState;
  hasActiveChild: boolean;
}

export type ReasonCodeMatch =
  | CodeMatch
  | { status: 'not_usable'; reason: ReasonCodeUnusable; code: string };

/**
 * A delivered reason value against the plant's library (D-P7-5): the exact match among the codes in force, then
 * the usability rule (active, in force, a leaf). A value that names exactly one code which is retired, not in force
 * yet or a parent is `not_usable` with the reason, so the event stays uncoded and the quarantine says why.
 */
export function matchReasonCode(
  entries: readonly ReasonEntry[],
  raw: string,
  at: Date,
): ReasonCodeMatch {
  const match = matchCode(entries, raw, at);
  if (match.status === 'ambiguous') return match;
  const named =
    match.status === 'resolved'
      ? entries.filter((entry) => entry.id === match.id)
      : exactMatches(entries, raw);
  if (named.length !== 1) return match;
  const [entry] = named;
  const reason = reasonCodeUsableAt(entry.state, at, entry.hasActiveChild);
  if (reason) return { status: 'not_usable', reason, code: entry.code };
  return match;
}

/** Codes whose id, code or name is the value (case-insensitive), whatever their validity. */
function exactMatches(
  entries: readonly ReasonEntry[],
  raw: string,
): ReasonEntry[] {
  const value = raw.trim().toLowerCase();
  return entries.filter(
    (entry) =>
      entry.id.toLowerCase() === value ||
      entry.code.toLowerCase() === value ||
      entry.name.toLowerCase() === value,
  );
}
