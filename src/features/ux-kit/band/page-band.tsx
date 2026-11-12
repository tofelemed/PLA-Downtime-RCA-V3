import type { ReactNode } from 'react';
import { useMediaQuery } from '../use-media-query';
import { FoldedBand } from './folded-band';

export interface PageBandProps {
  /** accessible name of the band (a `group`), e.g. "Analytics scope" */
  label: string;
  /** the object selector first, then the page's own controls */
  children: ReactNode;
  /** the page's exits and actions at the band's far end (main exit outlined with ↗, others flat with ↗) */
  end?: ReactNode;
  testId?: string;
  /**
   * what the band is set to, in its controls' words ("All units · Last 30 days · Include drafts"): below 640 px the
   * band folds into one button that reads it and opens the controls in a sheet (UI review X2). Without it the band
   * never folds.
   */
  summary?: string;
}

/** Below this width the band folds into its summary button (UI review X2). */
const UNFOLDED = '(min-width: 640px)';

/**
 * The band (owner page pattern, 11 Nov 2026): one card at the top of a page about one object or scope, holding the
 * selector, the page's own controls (dropdowns named by their options) and, at the far end, its links and actions.
 */
export function PageBand({ label, children, end, testId, summary }: PageBandProps) {
  const unfolded = useMediaQuery(UNFOLDED, true);
  if (summary && !unfolded) {
    return (
      <FoldedBand label={label} summary={summary} end={end} testId={testId}>
        {children}
      </FoldedBand>
    );
  }
  return (
    // bottom-aligned: a page's own field that still carries a label above lines up with the unlabelled controls
    <section role="group" aria-label={label} data-testid={testId} className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
      {children}
      {end && <div className="ms-auto flex flex-wrap items-center gap-3">{end}</div>}
    </section>
  );
}
