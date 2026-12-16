import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface CutTextProps {
  /** a Tailwind max-width class, e.g. `max-w-[12rem]`: the most the text may take in its column */
  widthClass: string;
  /** the full text on hover; by default the rendered words themselves */
  title?: string;
  /** a sentence added after the rendered words on hover (e.g. what a figure leaves out) */
  titleNote?: string;
  className?: string;
  testId?: string;
  children: ReactNode;
}

/**
 * Table text on one line, cut with an ellipsis at `widthClass`, the full words on hover (owner 16 Dec 2026: no
 * multi-line wrapping in a narrow column, no horizontal scroller). Without `title` the hover reads the rendered words,
 * so formatted figures (plant digits, durations) read the same in the cell and on hover.
 */
export function CutText({ widthClass, title, titleNote, className, testId, children }: CutTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || title) return;
    const words = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    node.title = titleNote ? `${words}. ${titleNote}` : words;
  });
  return (
    <span ref={ref} className={cn('block truncate', widthClass, className)} title={title} data-testid={testId}>
      {children}
    </span>
  );
}
