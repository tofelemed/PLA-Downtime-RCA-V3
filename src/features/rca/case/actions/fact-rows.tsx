import { Fragment, type ReactNode } from 'react';

export interface Fact {
  /** the row's label (text, or a `<label>` when the value is a field) */
  label: ReactNode;
  value: ReactNode;
  /** a stable key when the label is not text */
  key?: string;
  testId?: string;
}

/** Label and value rows of a bento card (owner 14 Dec 2026), as the record pages of Codes & failures. */
export function FactRows({ facts, testId }: { facts: readonly Fact[]; testId?: string }) {
  return (
    <dl className="grid items-baseline gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-[9rem_minmax(0,1fr)]" data-testid={testId}>
      {facts.map((fact, index) => (
        <Fragment key={fact.key ?? (typeof fact.label === 'string' ? fact.label : index)}>
          <dt className="text-muted-foreground">{fact.label}</dt>
          <dd className="mb-1 min-w-0 break-words sm:mb-0" data-testid={fact.testId}>
            {fact.value}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** An absent value in words, muted (rca-sme S3). */
export const Absent = ({ children }: { children: string }) => <span className="text-muted-foreground">{children}</span>;
