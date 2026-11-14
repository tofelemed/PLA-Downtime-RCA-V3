import { Fragment, type ReactNode } from 'react';

export interface Fact {
  label: string;
  value: ReactNode;
}

/** Label / value pairs of a record for readers (values as text, never disabled inputs). */
/** `framed` false (opt-in, page 54): inside a framed card the list has no frame of its own (no nested frames). */
export function FactsList({ facts, testId, framed = true }: { facts: readonly Fact[]; testId: string; framed?: boolean }) {
  return (
    <dl className={`grid max-w-3xl gap-x-4 gap-y-1 text-sm sm:grid-cols-[12rem_1fr] ${framed ? 'rounded-lg border bg-card p-4' : ''}`} data-testid={testId}>
      {facts.map((fact) => (
        <Fragment key={fact.label}>
          <dt className="text-muted-foreground">{fact.label}</dt>
          <dd className="mb-1 whitespace-pre-line sm:mb-0">{fact.value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
