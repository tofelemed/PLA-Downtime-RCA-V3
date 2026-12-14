import { useId, type ReactNode } from 'react';

/** Setting cards side by side from 1024 px (two, then three from 1280 px), the same height in a row (bento); stacked below. */
const GRID_CLASS = 'grid items-stretch gap-4 lg:grid-cols-2 xl:grid-cols-3';

export interface RuleGroupProps {
  /** the group's small heading ("Accounting") */
  title: string;
  children: ReactNode;
  testId?: string;
}

/** One group of rule cards on Loss accounting rules (owner 14 Dec 2026): a small heading, then its cards in a bento grid. */
export function RuleGroup({ title, children, testId }: RuleGroupProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="space-y-2" data-testid={testId}>
      <h2 id={headingId} className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h2>
      <div className={GRID_CLASS}>{children}</div>
    </section>
  );
}
