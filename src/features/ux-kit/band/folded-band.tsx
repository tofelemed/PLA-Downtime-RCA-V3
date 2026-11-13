import type { ReactNode } from 'react';
import { BandSheet } from './band-sheet';

export interface FoldedBandProps {
  label: string;
  /** what the band is set to, in its controls' own words ("All units · Last 30 days · Include drafts") */
  summary: string;
  children: ReactNode;
  end?: ReactNode;
  testId?: string;
}

/**
 * The band on a phone (UI review X2): one button that reads what the band is set to and opens the same controls,
 * in the same order with the far-end links last, in a bottom sheet (focus kept inside, Escape closes). Nothing is
 * removed; the first figure of the page moves up to the first screen.
 */
export function FoldedBand({ label, summary, children, end, testId }: FoldedBandProps) {
  return (
    <section role="group" aria-label={label} data-testid={testId} className="rounded-lg border bg-card p-2">
      <BandSheet label={label} summary={summary} end={end} testId={testId}>
        {children}
      </BandSheet>
    </section>
  );
}
