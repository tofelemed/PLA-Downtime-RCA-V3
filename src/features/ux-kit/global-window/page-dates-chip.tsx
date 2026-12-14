import { ActionIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { boxSizeClass, useControlPlace } from '../controls/control-place';

export interface PageDatesChipProps {
  /** drops the URL's dates: the header window applies again */
  onClear: () => void;
  testId: string;
}

/**
 * "Clear dates ×" (owner 13 Dec 2026, round 3): shown only while a link's exact dates (a drill, "View accounting", a
 * shift) override the header window on this page. Dates are picked in the header's "Custom range", never here.
 * As tall as the buttons of its place (owner 14 Dec 2026).
 */
export function PageDatesChip({ onClear, testId }: PageDatesChipProps) {
  const sizeClass = boxSizeClass(useControlPlace());
  return (
    <button
      type="button"
      onClick={onClear}
      className={cn('inline-flex items-center gap-1 rounded-full border bg-muted font-medium hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', sizeClass)}
      aria-label="Clear dates: use the header window"
      title="This page shows the dates of the link that opened it"
      data-testid={testId}
    >
      Clear dates
      <ActionIcon.close className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}
