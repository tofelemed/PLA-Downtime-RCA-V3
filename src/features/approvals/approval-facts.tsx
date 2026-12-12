import type { ReactNode } from 'react';

/** One fact of an approval card ("Requested by", "Reason" …): a muted label beside its value, aligned in a grid. */
export function ApprovalFact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
