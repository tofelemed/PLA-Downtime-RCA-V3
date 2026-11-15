import type { ReactNode } from 'react';

/** One label/value row: the label, then its value (a word, a figure, or a small element such as the zone with its source). */
export type Fact = readonly [term: string, value: ReactNode];

/**
 * The one fact layout of the Plant settings cards (UI review 62.4): a label/value list, the label above its value on a
 * phone and beside it from 640 px. Display, week, loss accounting and plant facts all read this way.
 */
export function FactList({ facts, testId }: { facts: readonly Fact[]; testId?: string }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]" data-testid={testId}>
      {facts.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-muted-foreground">{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
