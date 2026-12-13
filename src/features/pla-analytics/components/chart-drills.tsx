import { Link, type To } from 'react-router-dom';

/** One line or bar of a chart that leads to the records behind it. */
export interface ChartDrillItem {
  key: string;
  label: string;
  to: To;
}

export interface ChartDrillsProps {
  /** the row's lead, e.g. "Show what is behind a bar:" */
  lead: string;
  items: readonly ChartDrillItem[];
  testId?: string;
  /** test id of each link (its `data-key` is the item's key) */
  itemTestId?: string;
}

/** A compact chip: no underline, the action colour on hover (owner 13 Dec 2026: "restyle Show what is behind a bar"). */
const CHIP_CLASS =
  'inline-flex h-6 items-center rounded-full border bg-card px-2.5 text-xs text-foreground no-underline transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * The lines or bars of a chart that lead somewhere, as keyboard-reachable chips under the chart (owner D11-1: every
 * figure drills down). Nothing when none leads anywhere.
 */
export function ChartDrills({ lead, items, testId, itemTestId }: ChartDrillsProps) {
  if (items.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs" data-testid={testId}>
      <span className="me-1 text-muted-foreground">{lead}</span>
      {items.map((item) => (
        <Link key={item.key} to={item.to} className={CHIP_CLASS} data-testid={itemTestId} data-key={item.key}>
          {item.label}
        </Link>
      ))}
    </p>
  );
}
