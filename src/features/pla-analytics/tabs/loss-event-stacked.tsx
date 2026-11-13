import type { ReactNode } from 'react';
import { StackedCell } from '@/features/ux-kit/data-table';

export interface LossEventStackedProps {
  /** "29 Oct 09:30 · Downtime · 12 min": start, then unit and type when shown, then duration */
  first: readonly ReactNode[];
  /** the reason and, when a loss line is attributed, the lost quantity */
  second: readonly ReactNode[];
  /** the RCA state or "Start investigation", on a line of its own */
  action: ReactNode;
}

/**
 * One loss event as a stacked row on a phone (UI review 3.1, the shared X16 cell): what happened and when on the first
 * line, the reason and the attributed loss on the second, the RCA on the third. Every column of the wide table is
 * still there.
 */
export function LossEventStacked({ first, second, action }: LossEventStackedProps) {
  return (
    <StackedCell
      testId="loss-event-stacked"
      lines={[
        { parts: first, tone: 'strong', keepWhole: true, testId: 'loss-event-line-1' },
        { parts: second, tone: 'muted', testId: 'loss-event-line-2' },
      ]}
      action={action}
      actionTestId="loss-event-action"
    />
  );
}
