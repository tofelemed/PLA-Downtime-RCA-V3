import { useRef, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useOverflowEdges } from './use-overflow-edges';

export interface OverflowRegionProps {
  /** what the box holds, e.g. the table caption; the region is named "<label> (scrolls sideways)" */
  label: string;
  children: ReactNode;
  /** a table known to be wide: a focusable region even while it fits */
  alwaysRegion?: boolean;
  className?: string;
  style?: CSSProperties;
  testId?: string;
  /** `data-*` attributes of the scroll box */
  attributes?: Record<`data-${string}`, string | undefined>;
}

/**
 * The scroll box of a wide table (UI review X5 b, c): while its content is wider than the card it is a labelled,
 * keyboard-focusable region (axe scrollable-region-focusable), and a fade on the end edge says more columns
 * follow until the reader has scrolled to them. Shared by `DataTable` and hand-written tables.
 */
export function OverflowRegion({ label, children, alwaysRegion = false, className, style, testId, attributes }: OverflowRegionProps) {
  const box = useRef<HTMLDivElement>(null);
  const edges = useOverflowEdges(box);
  const region = alwaysRegion || edges.overflowing ? { role: 'region', tabIndex: 0, 'aria-label': `${label} (scrolls sideways)` } : {};
  return (
    <div className="relative">
      <div
        ref={box}
        className={cn('relative w-full overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}
        style={style}
        data-testid={testId}
        {...attributes}
        {...region}
      >
        {children}
      </div>
      {edges.overflowing && !edges.atEnd && (
        <span aria-hidden="true" data-testid="scroll-fade-end" className="pointer-events-none absolute inset-y-0 end-0 w-8 bg-gradient-to-l from-card to-transparent" />
      )}
    </div>
  );
}
