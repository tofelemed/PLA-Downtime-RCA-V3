import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { statementRows, type StatementRow } from '@/features/plan-dashboard/model/loss-accounting-statement';

type Key = keyof LossStatementView;

export interface TotalTile extends StatementRow {
  /** the figure the rest of the card explains */
  highlight?: boolean;
}

export interface LedgerRow extends StatementRow {
  /** the sign before the label: "−" before the recovery and "=" before the result, so the subtraction reads even at 0 (UI review 2.8) */
  op: '' | '−' | '=';
}

const TILE_KEYS: readonly Key[] = ['planned', 'actual', 'shortfall', 'unaccounted'];
const KIND_KEYS: readonly Key[] = ['availability', 'performance', 'quality', 'transitionWithinStandard', 'transitionOverStandard', 'idleNoDemand', 'unaccountedClassified'];
const LEDGER_OPS: ReadonlyArray<readonly [Key, LedgerRow['op']]> = [
  ['grossAttributed', ''],
  ['recovery', '−'],
  ['netAccounted', '='],
  ['toleranceAdjustment', ''],
];

/** The statement's rows by key (optional rows only when not zero, as on the statement). */
function rowsByKey(statement: LossStatementView): ReadonlyMap<Key, StatementRow> {
  return new Map(statementRows(statement).map((row) => [row.key, row]));
}

function pick(rows: ReadonlyMap<Key, StatementRow>, keys: readonly Key[]): StatementRow[] {
  return keys.flatMap((key) => {
    const row = rows.get(key);
    return row ? [row] : [];
  });
}

/** The four headline tiles of the Total (owner D8, Option A): Planned, Actual good, Production shortfall, Unaccounted loss. */
export function totalTiles(statement: LossStatementView): TotalTile[] {
  return pick(rowsByKey(statement), TILE_KEYS).map((row) => (row.key === 'shortfall' ? { ...row, highlight: true } : row));
}

/** "Losses by kind": the three OEE components, then transition and classified unaccounted when not zero. */
export function lossKindRows(statement: LossStatementView): StatementRow[] {
  return pick(rowsByKey(statement), KIND_KEYS);
}

/** "How it is accounted": gross attributed − recovery = net accounted, then the tolerance adjustment when not zero. */
export function ledgerRows(statement: LossStatementView): LedgerRow[] {
  const rows = rowsByKey(statement);
  return LEDGER_OPS.flatMap(([key, op]) => {
    const row = rows.get(key);
    // only the result line is bold here: gross attributed opens the sum instead of closing one
    return row ? [{ ...row, op, total: key === 'netAccounted' }] : [];
  });
}

/**
 * How much of a loss-kind bar to fill: the figure as a share of the gross attributed loss, between 0 and 1.
 * Drawing only — no share is printed or used as a figure. Null (no bar) when the gross is zero or unknown.
 */
export function barShare(value: string | null, gross: string | null): number | null {
  if (value === null || gross === null) return null;
  const whole = Number(gross);
  if (!(whole > 0)) return null;
  return Math.min(1, Math.max(0, Number(value) / whole));
}
