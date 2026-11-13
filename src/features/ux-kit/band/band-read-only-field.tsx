import type { ReactNode } from 'react';

/**
 * The design system's read-only field at the band's 36 px height (skill §8, D2-2), as the period forms' band; below
 * 640 px a long span ("Production loss · 29 Oct 00:00 – 30 Oct 00:00") wraps inside it instead of widening the page.
 */
const READ_ONLY =
  'inline-flex min-h-9 min-w-[9rem] max-w-full items-center rounded-md border border-border-subtle bg-surface-raised px-3 py-1 text-sm font-medium sm:whitespace-nowrap';
const FACTS = 'inline-flex min-h-9 items-center text-sm text-muted-foreground';

export interface BandReadOnlyFieldProps {
  /** the field's accessible name ("Event") */
  label: string;
  children: ReactNode;
  testId?: string;
}

/** An object band's object, stated once in a read-only field (page 20's event band, shared with page 30). */
export function BandReadOnlyField({ label, children, testId }: BandReadOnlyFieldProps) {
  return (
    <span role="textbox" aria-readonly="true" aria-label={label} tabIndex={0} className={READ_ONLY} data-testid={testId}>
      {children}
    </span>
  );
}

/** The muted facts beside the band's read-only field ("HDPE Extruder 1 · Main drive and gearbox · 1 h"). */
export function BandFacts({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <span className={FACTS} data-testid={testId}>
      {children}
    </span>
  );
}
