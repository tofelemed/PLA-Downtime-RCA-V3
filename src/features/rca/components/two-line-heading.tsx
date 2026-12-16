import type { UnitHeading } from '@/features/ux-kit/data-table';

/**
 * A long report-table heading on two lines with the same words (owner 16 Dec 2026: tables fit the card at 1366 px), the
 * unit in a `normal-case` span so the uppercase header never turns "t" into "T"; `headerLabel` keeps the one-line name.
 * Spread it into a column: `{ id, ...twoLineHeading('Approved', 'lost quantity', uom), cell }`.
 */
export function twoLineHeading(first: string, second: string, unit?: string | null): UnitHeading {
  const kept = unit ? ` (${unit})` : '';
  return {
    header: (
      <>
        <span className="block">{first}</span>
        <span className="block">
          {second}
          {kept && <span className="normal-case">{kept}</span>}
        </span>
      </>
    ),
    headerLabel: `${first} ${second}${kept}`,
  };
}
