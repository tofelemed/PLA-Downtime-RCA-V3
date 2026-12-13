import type { ReactNode } from 'react';

export interface FormFactItem {
  term: string;
  value: ReactNode;
  /** test id of the value */
  testId?: string;
}

/** Read-only facts of the event form as labels: a muted term above its value, side by side ("Start 14 Nov 18:00"). */
export function FormFacts({ items, testId, title }: { items: readonly FormFactItem[]; testId?: string; title?: string }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm" data-testid={testId} title={title}>
      {items.map((item) => (
        <div key={item.term} className="min-w-0 space-y-0.5">
          <dt className="text-xs text-muted-foreground">{item.term}</dt>
          <dd className="tabular-nums" data-testid={item.testId}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
