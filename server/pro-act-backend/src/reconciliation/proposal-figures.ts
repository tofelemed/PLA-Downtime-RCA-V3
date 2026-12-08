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

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The reported loss value of a `values` part: its view and, per currency, amount and status (not the policy version). */
function reported(values: Row): unknown {
  const amounts = Array.isArray(values.amounts)
    ? (values.amounts as Row[])
    : [];
  return {
    view: text(values.view),
    amounts: amounts
      .map((a) => ({
        currency: text(a.currency),
        amount: typeof a.amount === 'string' ? a.amount : null,
        status: text(a.status),
      }))
      .sort((a, b) => a.currency.localeCompare(b.currency)),
  };
}

/**
 * Ruling 8 Dec (money-only restatement): the valued amounts (USD) of both sides are equal. Compared only when both
 * sides carry them — a run calculated before plan 2.6 has no frozen valuation, so its approved figures hold no money.
 */
function sameValues(before: unknown, after: unknown): boolean {
  if (!isRow(before) || !isRow(after)) return true;
  return sha256(reported(before)) === sha256(reported(after));
}

/**
 * P5 review (P7 ruling, 5.5 T5.1): whether a change after approval leaves the approved figures as they are — both
 * ledgers' totals, the reconciled slices and the valued amounts equal (ruling 8 Dec: reported values changing is a
 * restatement), and no approved line re-coded. A new input hash alone (an event edit, a linked investigation, an
 * engine-key change) is then no restatement: no proposal is raised.
 */
export function sameFigures(before: Row, after: Row): boolean {
  const coding = after.codingChanges;
  if (Array.isArray(coding) && coding.length > 0) return false;
  return (
    sha256(ordered(before.ledgers)) === sha256(ordered(after.ledgers)) &&
    sha256(ordered(before.slices)) === sha256(ordered(after.slices)) &&
    sameValues(before.values, after.values)
  );
}
