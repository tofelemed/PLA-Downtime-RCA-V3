import type { ReactNode } from 'react';

export interface LossEventStackedProps {
  /** "29 Oct 09:30 · Downtime · 12 min": start, then unit and type when shown, then duration */
  first: readonly ReactNode[];
  /** the reason and, when a loss line is attributed, the lost quantity */
  second: readonly ReactNode[];
  /** the RCA state or "Start investigation", on a line of its own */
  action: ReactNode;
}

/**
 * The parts with " · " between them. The no-break space before the dot keeps it with the part before it, so a
 * wrapped line never starts with "·" and a dot is never left alone on a line (batch B1 check).
 */
function Joined({ parts, keepWhole }: { parts: readonly ReactNode[]; keepWhole?: boolean }) {
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && ' · '}
          <span className={keepWhole ? 'whitespace-nowrap' : undefined}>{part}</span>
        </span>
      ))}
    </>
  );
}

/**
 * One loss event as a stacked row on a phone (UI review 3.1): what happened and when on the first line, the reason
 * and the attributed loss on the second, the RCA on the third. Every column of the wide table is still there.
 */
export function LossEventStacked({ first, second, action }: LossEventStackedProps) {
  return (
    <div className="space-y-0.5 py-0.5" data-testid="loss-event-stacked">
      <div className="font-medium" data-testid="loss-event-line-1">
        <Joined parts={first} keepWhole />
      </div>
      <div className="text-muted-foreground" data-testid="loss-event-line-2">
        <Joined parts={second} />
      </div>
      <div data-testid="loss-event-action">{action}</div>
    </div>
  );
}
