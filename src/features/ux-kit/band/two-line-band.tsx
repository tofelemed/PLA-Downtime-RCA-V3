import type { ReactNode } from 'react';
import { BAND_END_CLASS } from './band-end';
import { BandSheet } from './band-sheet';

/** The page's own controls on the band's second line (UI review X18). */
export interface BandSecondLine {
  /** names the line's group and, below 640 px, its button and sheet ("Filters") */
  label: string;
  /** what the controls are set to, in their options' words: the phone button reads it */
  summary: string;
  /**
   * the controls; none while they wait for the object (the line is then left out, and the band keeps its element, so
   * the selector is not rebuilt when the object arrives)
   */
  content: ReactNode;
  /** the band's last line at every width (e.g. a notice about a typed date) */
  note?: ReactNode;
}

export interface TwoLineBandProps {
  label: string;
  /** line 1: the object (selector, steppers, its identity and state) */
  children: ReactNode;
  /** the exits, at the far end of line 1 */
  end?: ReactNode;
  second: BandSecondLine;
  /** false below 640 px: line 1 stays and line 2 folds into its sheet */
  unfolded: boolean;
  testId?: string;
}

/** Line 2 in a row from 640 px; below it one button reading the controls that opens them in a sheet (X2). */
function SecondLine({ second, unfolded, testId }: Pick<TwoLineBandProps, 'second' | 'unfolded' | 'testId'>) {
  if (!unfolded) {
    return (
      <BandSheet label={second.label} summary={second.summary} testId={testId ? `${testId}-filters` : undefined}>
        {second.content}
      </BandSheet>
    );
  }
  return (
    <div role="group" aria-label={second.label} className="flex flex-wrap items-center gap-3" data-band-line="2">
      {second.content}
    </div>
  );
}

/**
 * The object-page band (UI review X18): line 1 holds the object with the exits at the far end, line 2 the page's own
 * filters, each line one height. Below 640 px line 1 stays (it wraps) and line 2 becomes one button reading the
 * filters that opens them in a sheet (X2).
 */
export function TwoLineBand({ label, children, end, second, unfolded, testId }: TwoLineBandProps) {
  return (
    <section role="group" aria-label={label} data-testid={testId} className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center gap-3" data-band-line="1">
        {children}
        {end && <div className={BAND_END_CLASS}>{end}</div>}
      </div>
      {second.content && <SecondLine second={second} unfolded={unfolded} testId={testId} />}
      {second.note}
    </section>
  );
}
