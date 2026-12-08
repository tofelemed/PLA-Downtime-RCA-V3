import type { StarvationAtOriginView } from '@/api/v2/types/reports';
import { DurationText } from '@/features/ux-kit/duration-text';
import { countedAtOriginText } from '../model/breakdown-label';

export interface CountedAtOriginProps {
  /** the report whose `starvationAtOrigin` (OD9) lists derived starvation already counted at an origin unit in the scope */
  report: { starvationAtOrigin?: readonly StarvationAtOriginView[] } | undefined;
}

/**
 * OD9 (7.7d): when the scope holds both the starved unit and the upstream unit whose stop starved it, the starved time
 * is counted once, at the upstream stop. The server leaves it out of Total downtime and lists it here.
 */
export function CountedAtOrigin({ report }: CountedAtOriginProps) {
  const rows = report?.starvationAtOrigin ?? [];
  if (rows.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs text-muted-foreground" data-testid="counted-at-origin">
      {rows.map((row) => (
        <li key={row.originUnitId}>
          {countedAtOriginText(row)}: <DurationText seconds={row.seconds} />, not in Total downtime
        </li>
      ))}
    </ul>
  );
}
