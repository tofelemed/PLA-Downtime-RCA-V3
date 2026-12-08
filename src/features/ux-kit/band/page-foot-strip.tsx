import type { MouseEventHandler } from 'react';
import { Link, type To } from 'react-router-dom';

export interface PageFootStripProps {
  /** the selected item said once, e.g. its time span ("12 Oct – 11 Nov 2026"); none on a page that shows no figures */
  summary?: string;
  /**
   * the forward link: the next page or tab in the order a user works; opt-in `state` is carried with it (a tab of an
   * object page keeps the navigation state the page was opened with, page 10); opt-in `onClick` builds the target again
   * at click time (`useLatestLinkClick`, filter race)
   */
  next?: { to: To; label: string; state?: unknown; onClick?: MouseEventHandler<HTMLAnchorElement> };
  testId?: string;
}

/** The foot strip (owner page pattern, 11 Nov 2026): the selected item once and "Next: X →". */
export function PageFootStrip({ summary, next, testId }: PageFootStripProps) {
  return (
    <footer data-testid={testId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-2.5 text-sm text-muted-foreground">
      {summary && <span>{summary}</span>}
      {next && (
        <Link to={next.to} state={next.state} onClick={next.onClick} className="ms-auto font-semibold text-primary hover:underline">
          Next: {next.label} →
        </Link>
      )}
    </footer>
  );
}
