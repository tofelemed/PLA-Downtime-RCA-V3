import { useId, type ReactNode } from 'react';

export interface StepSectionProps {
  title: string;
  /** a short fact on the label's line, after a middle dot ("Plant clock (Asia/Tehran)") */
  aside?: ReactNode;
  /** a glyph right after the label (the "!" of a notice) */
  glyph?: ReactNode;
  /** the section's one action at the right end of its label (the source's Override) */
  action?: ReactNode;
  children: ReactNode;
  testId?: string;
}

/**
 * A titled section of a step: the label with its fact, glyph and action on one line, then the fields side by side at
 * their own widths, wrapping on narrow screens. Sections after the first are separated by a rule.
 */
export function StepSection({ title, aside, glyph, action, children, testId }: StepSectionProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} data-testid={testId} className="min-w-0 space-y-3 border-t border-border-subtle pt-4 first:border-t-0 first:pt-0">
      <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">
        <h3 id={titleId} className="text-sm font-semibold" data-testid="step-section-title">
          {title}
        </h3>
        {aside && <span className="text-sm text-muted-foreground">· {aside}</span>}
        {glyph}
        {action && <div className="ml-auto">{action}</div>}
      </div>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">{children}</div>
    </section>
  );
}
