import { sha256 } from './reviewed-content';

type Row = Record<string, unknown>;

const text = (value: unknown): string =>
  typeof value === 'string' ? value : '';
const keyOf = (row: Row) => `${text(row.sliceId)}|${text(row.ledger)}`;

/** The rows of a figures part in a stable order (slice, ledger), so equal figures hash equally. */
function ordered(part: unknown): Row[] {
  if (!Array.isArray(part)) return [];
  return [...(part as Row[])].sort((a, b) => keyOf(a).localeCompare(keyOf(b)));
}

/**
 * P5 review (P7 ruling, 5.5 T5.1): whether a change after approval leaves the approved figures as they are — both
 * ledgers' totals and the reconciled slices equal, and no approved line re-coded. A new input hash alone (an event
 * edit, a linked investigation, an engine-key change) is then no restatement: no proposal is raised.
 */
export function sameFigures(before: Row, after: Row): boolean {
  const coding = after.codingChanges;
  if (Array.isArray(coding) && coding.length > 0) return false;
  return (
    sha256(ordered(before.ledgers)) === sha256(ordered(after.ledgers)) &&
    sha256(ordered(before.slices)) === sha256(ordered(after.slices))
  );
}
