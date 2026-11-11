import type { ReactNode } from 'react';

export interface PageBandProps {
  /** accessible name of the band (a `group`), e.g. "Analytics scope" */
  label: string;
  /** the object selector first, then the page's own controls */
  children: ReactNode;
  /** the page's exits and actions at the band's far end (main exit outlined with ↗, others flat with ↗) */
  end?: ReactNode;
  testId?: string;
}

/**
 * The band (owner page pattern, 11 Nov 2026): one card at the top of a page about one object or scope, holding the
 * selector, the page's own controls (dropdowns named by their options) and, at the far end, its links and actions.
 */
export function PageBand({ label, children, end, testId }: PageBandProps) {
  return (
    // bottom-aligned: a page's own field that still carries a label above lines up with the unlabelled controls
    <section role="group" aria-label={label} data-testid={testId} className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
      {children}
      {end && <div className="ms-auto flex flex-wrap items-center gap-3">{end}</div>}
    </section>
  );
}
