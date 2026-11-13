import type { ReactNode } from 'react';
import { PageBand, type BandSecondLine } from '@/features/ux-kit/band';

export interface ReliabilityBandProps {
  /** what the band is set to, in its options' words: below 640 px the band is one button reading it (X2) */
  summary: string;
  /** the selects that shape the list on line 2 ("Filters"); left out when one control would stand alone (page 14 F2) */
  second?: BandSecondLine;
  /** line 1: the scope */
  children: ReactNode;
}

/**
 * The band of the Asset reliability analysis pages (ruling S3): line 1 the scope, line 2 the selects that change the
 * view at fixed widths, fields named by their options (labels for screen readers); one summary button below 640 px.
 */
export function ReliabilityBand({ summary, second, children }: ReliabilityBandProps) {
  return (
    <PageBand label="Reliability scope" testId="reliability-band" summary={summary} second={second}>
      {children}
    </PageBand>
  );
}
