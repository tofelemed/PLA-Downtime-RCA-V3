import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface RecordFact {
  label: string;
  /** the value as text or an element; empty reads "Not set" */
  value: ReactNode;
  /** a long text (description, spec): the whole row, line breaks kept */
  wide?: boolean;
  /** opt-in: a monospace identifier (a code) */
  mono?: boolean;
}

const isEmpty = (value: ReactNode) => value === '' || value === null || value === undefined;

/**
 * A record's facts as label + value rows (owner 14 Dec 2026): a muted label beside its value, two pairs a row from
 * 768 px (`oneColumn` in a narrow card), a long text across the row; 13 px, one weight.
 */
export function RecordFacts({ facts, testId, oneColumn = false }: { facts: readonly RecordFact[]; testId?: string; oneColumn?: boolean }) {
  return (
    <dl className={cn('grid gap-x-8 gap-y-2 text-[13px]', !oneColumn && 'md:grid-cols-2')} data-testid={testId}>
      {facts.map((fact) => (
        <div key={fact.label} className={cn('grid min-w-0 grid-cols-[9rem_minmax(0,1fr)] gap-3', fact.wide && 'md:col-span-2')}>
          <dt className="text-muted-foreground">{fact.label}</dt>
          <dd className={cn('min-w-0 break-words', fact.wide && 'whitespace-pre-wrap', fact.mono && 'font-mono', isEmpty(fact.value) && 'text-muted-foreground')}>
            {isEmpty(fact.value) ? 'Not set' : fact.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
