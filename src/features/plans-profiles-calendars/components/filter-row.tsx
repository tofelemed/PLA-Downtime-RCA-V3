import type { ReactNode } from 'react';
import { PageBand } from '@/features/ux-kit/band';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';

export interface FilterRowProps {
  /** accessible name of the row (a `group`) */
  label: string;
  /** what the filters are set to, in their own words: below 640 px the row folds into one button reading it */
  summary: string;
  testId?: string;
  children: ReactNode;
}

/**
 * The plan pages' filter row on the global standard (owner P01, 13 Dec 2026; as the Reports filter row): the controls
 * on one compact line without a card, each as wide as its content. Below 640 px it folds into the band's summary
 * button, which opens the same controls in a sheet.
 */
export function FilterRow({ label, summary, testId, children }: FilterRowProps) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  if (!wide) {
    return (
      <PageBand label={label} summary={summary} testId={testId}>
        {children}
      </PageBand>
    );
  }
  return (
    <section role="group" aria-label={label} data-testid={testId} className="flex flex-wrap items-center gap-2">
      {children}
    </section>
  );
}
