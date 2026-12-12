import type { ReactNode } from 'react';

export interface HelpAfterTitleProps {
  /** the title, rendered inline (e.g. a heading with `inline`) */
  title: ReactNode;
  help: ReactNode;
}

/**
 * A title with its "?" right after it on the title's line (style reference §5): 4 px after the last word, joined to
 * it by a CSS word joiner, so the "?" never wraps onto a line by itself while the title itself still wraps.
 */
export function HelpAfterTitle({ title, help }: HelpAfterTitleProps) {
  return (
    <div className="min-w-0">
      {title}
      <span className="ms-[3px] whitespace-nowrap before:content-['\2060']" data-testid="title-help">
        {help}
      </span>
    </div>
  );
}
