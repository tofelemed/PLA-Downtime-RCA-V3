import { Link, type To } from 'react-router-dom';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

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

/**
 * The lines or bars of a chart that lead somewhere, as keyboard-reachable links under the chart (owner D11-1: every
 * figure drills down; page 1's waterfall pattern). Nothing when none leads anywhere.
 */
export function ChartDrills({ lead, items, testId, itemTestId }: ChartDrillsProps) {
  if (items.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" data-testid={testId}>
      <span className="text-muted-foreground">{lead}</span>
      {items.map((item) => (
        <Link key={item.key} to={item.to} className={LINK_CLASS} data-testid={itemTestId} data-key={item.key}>
          {item.label}
        </Link>
      ))}
    </p>
  );
}
