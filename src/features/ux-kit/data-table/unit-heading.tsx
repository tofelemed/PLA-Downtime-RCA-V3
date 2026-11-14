import type { ReactNode } from 'react';

/** The `header` and `headerLabel` of a `DataTableColumn` whose heading names a unit. */
export interface UnitHeading {
  header: ReactNode;
  headerLabel?: string;
}

/**
 * A report-table heading with its unit, "Target (t)" (UI review X17): the unit sits in a `normal-case` span, so the
 * uppercase report header never turns "t" into "T", and `headerLabel` gives screen readers the same words. Without a
 * unit the heading is the bare name. Spread it into a column: `{ id, ...unitHeading('Target', uom), cell }`.
 * Opt-in `symbol` (UI review 38.1): a quantity's symbol joins the unit in the span, "Standard uncertainty u (t)", so
 * "u" never reads as the expanded uncertainty "U".
 */
export function unitHeading(name: string, unit: string | null | undefined, symbol?: string): UnitHeading {
  const kept = [symbol, unit ? `(${unit})` : null].filter(Boolean).join(' ');
  if (!kept) return { header: name };
  return {
    header: (
      <>
        {name} <span className="normal-case">{kept}</span>
      </>
    ),
    headerLabel: `${name} ${kept}`,
  };
}
