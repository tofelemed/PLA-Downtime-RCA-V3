import type { ReactNode } from 'react';

export interface LossEventStackedProps {
  /** "29 Oct 09:30 · Downtime · 12 min": start, then unit and type when shown, then duration */
  first: readonly ReactNode[];
  /** the reason, the attributed quantity and the RCA state or action */
  second: readonly ReactNode[];
}

const joined = (parts: readonly ReactNode[]) =>
  parts.map((part, i) => (
    <span key={i}>
      {i > 0 && ' · '}
      {part}
    </span>
  ));

/**
 * One loss event as a stacked two-line row on a phone (UI review 3.1): what happened and when on the first line, the
 * reason, the attributed loss and the RCA on the second. Every column of the wide table is still there.
 */
export function LossEventStacked({ first, second }: LossEventStackedProps) {
  return (
    <div className="space-y-0.5 py-0.5" data-testid="loss-event-stacked">
      <div className="font-medium" data-testid="loss-event-line-1">
        {joined(first)}
      </div>
      <div className="flex flex-wrap items-center gap-x-1 text-muted-foreground" data-testid="loss-event-line-2">
        {joined(second)}
      </div>
    </div>
  );
}
