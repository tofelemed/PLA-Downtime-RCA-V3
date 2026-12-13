import type { ReactNode } from 'react';

/** One line of a stacked phone row. */
export interface StackedLine {
  /**
   * the facts of the line, joined by " · ". A fact the row does not have is left out by the caller: without its column
   * heading a bare "—" says nothing (batch B1 check)
   */
  parts: readonly ReactNode[];
  /** a status badge after the facts, set off by a space rather than a dot */
  badge?: ReactNode;
  /** `strong`: the row's name; `muted`: supporting facts; plain by default */
  tone?: 'strong' | 'muted';
  /** keep each part on one line (short parts: dates, a figure with its name); long parts such as a reason may wrap */
  keepWhole?: boolean;
  testId?: string;
}

export interface StackedCellProps {
  /** the lines in decision order; a line with no part and no badge is left out */
  lines: readonly StackedLine[];
  /** a link or button on a line of its own, last */
  action?: ReactNode;
  testId?: string;
  actionTestId?: string;
  /** data attributes of the row the specs read (e.g. `data-period-id`) */
  attributes?: Readonly<Record<string, string | undefined>>;
}

const TONE_CLASS: Readonly<Record<NonNullable<StackedLine['tone']>, string>> = {
  strong: 'text-foreground',
  muted: 'text-muted-foreground',
};

/**
 * The parts with " · " between them. The no-break space before the dot keeps it with the part before it, so a
 * wrapped line never starts with "·" and a dot is never left alone on a line (batch B1 check).
 */
function Joined({ parts, keepWhole }: Pick<StackedLine, 'parts' | 'keepWhole'>) {
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && '\u00a0· '}
          <span className={keepWhole ? 'whitespace-nowrap' : undefined}>{part}</span>
        </span>
      ))}
    </>
  );
}

/**
 * One table row as stacked lines below 640 px (UI review X16, 3.1): a page hands the one column of its narrow table a
 * cell with its facts in decision order, and every fact of the wide row is still there. The row keeps its click,
 * keyboard opening and accessible name, because the table row around it is unchanged.
 */
export function StackedCell({ lines, action, testId, actionTestId, attributes }: StackedCellProps) {
  const shown = lines.filter((line) => line.parts.length > 0 || line.badge);
  return (
    <div className="space-y-0.5 py-0.5" data-testid={testId} {...attributes}>
      {shown.map((line, i) => (
        <div key={line.testId ?? i} className={line.tone ? TONE_CLASS[line.tone] : undefined} data-testid={line.testId}>
          <Joined parts={line.parts} keepWhole={line.keepWhole} />
          {line.badge && (
            <>
              {line.parts.length > 0 && ' '}
              {line.badge}
            </>
          )}
        </div>
      ))}
      {action && <div data-testid={actionTestId}>{action}</div>}
    </div>
  );
}
