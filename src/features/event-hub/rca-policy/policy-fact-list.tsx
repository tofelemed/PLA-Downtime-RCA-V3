import { cn } from '@/lib/utils';

export interface PolicyFactRow {
  key: string;
  label: string;
  value: string;
  /** a switched-off rule: the value is muted */
  off?: boolean;
}

/**
 * A rule card's label + value rows (owner 14 Dec 2026): the muted label beside its value from 640 px, label above value on a
 * phone; 13 px, one weight.
 */
export function PolicyFactList({ rows, testId }: { rows: readonly PolicyFactRow[]; testId?: string }) {
  return (
    <dl className="grid gap-y-2 text-[13px]" data-testid={testId}>
      {rows.map((row) => (
        <div key={row.key} className="grid min-w-0 grid-cols-1 gap-x-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className={cn('min-w-0 break-words', row.off && 'text-muted-foreground')}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
