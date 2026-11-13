import type { ReactNode } from 'react';

export interface ToolPartProps {
  title: string;
  /** a badge beside the title (e.g. the 5-Why depth, "Guide") */
  aside?: ReactNode;
  children: ReactNode;
  testId?: string;
}

/**
 * A titled part of a method's card (page 19 rulings 25, 29): a small uppercase heading with its badge, then the part.
 * Parts after the first are set off by a rule, inside the one card (no frame of their own). The heading names the part;
 * the part is not a labelled group, so its fields keep their own names (the 5-Why "Root cause" field).
 */
export function ToolPart({ title, aside, children, testId }: ToolPartProps) {
  return (
    <div className="min-w-0 space-y-3 border-t pt-4 first:border-t-0 first:pt-0" data-testid={testId}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </div>
  );
}
