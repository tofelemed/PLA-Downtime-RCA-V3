import type { ReactNode } from 'react';
import { useMediaQuery } from '../use-media-query';
import { BAND_END_CLASS } from './band-end';
import { FoldedBand } from './folded-band';
import { TwoLineBand, type BandSecondLine } from './two-line-band';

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
   * never folds. With `second` (opt-in, a scope band of two lines, page 13 F1) both lines and the far end fold into it.
   */
  summary?: string;
  /**
   * an object page's own filters on a second line (UI review X18): `children` and `end` make line 1, these line 2.
   * Below 640 px line 1 stays and only line 2 folds into its sheet, unless the band also has a `summary`.
   */
  second?: BandSecondLine;
}

/** Below this width the band folds into its summary button (UI review X2). */
const UNFOLDED = '(min-width: 640px)';

/**
 * The band (owner page pattern, 11 Nov 2026): one card at the top of a page about one object or scope, holding the
 * selector, the page's own controls (dropdowns named by their options) and, at the far end, its links and actions.
 */
export function PageBand({ label, children, end, testId, summary, second }: PageBandProps) {
  const unfolded = useMediaQuery(UNFOLDED, true);
  if (summary && !unfolded) {
    return (
      <FoldedBand label={label} summary={summary} end={end} testId={testId}>
        {children}
        {second?.content}
        {second?.note}
      </FoldedBand>
    );
  }
  if (second) {
    return (
      <TwoLineBand label={label} end={end} second={second} unfolded={unfolded} testId={testId}>
        {children}
      </TwoLineBand>
    );
  }
  return (
    // bottom-aligned: a page's own field that still carries a label above lines up with the unlabelled controls
    <section role="group" aria-label={label} data-testid={testId} className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
      {children}
      {end && <div className={BAND_END_CLASS}>{end}</div>}
    </section>
  );
}
