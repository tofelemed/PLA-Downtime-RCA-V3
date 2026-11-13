import type { ReactNode } from 'react';
import { HEAD_CELL } from '@/features/ux-kit/data-table';
import { cn } from '@/lib/utils';

export interface FmeaColumn {
  label: string;
  /** numbers (ratings, RPN) are right-aligned */
  numeric?: boolean;
}

export interface FmeaTableProps {
  /** names the table (or the phone list) */
  caption: string;
  columns: readonly FmeaColumn[];
  editable: boolean;
  /** below 640 px the rows stack as labelled fields in a list (ruling 29) */
  stacked: boolean;
  empty: boolean;
  children: ReactNode;
}

const HEAD = cn(HEAD_CELL, 'whitespace-nowrap px-2 py-2');

/** The rows of an FMEA part: a compact table in the shared header look (§13 rule 1), or a list of stacked rows on phones. */
export function FmeaTable({ caption, columns, editable, stacked, empty, children }: FmeaTableProps) {
  if (empty) return <p className="text-sm text-muted-foreground">None yet.</p>;
  if (stacked) {
    return (
      <ul aria-label={caption} className="space-y-3">
        {children}
      </ul>
    );
  }
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full border-collapse" aria-label={caption}>
        <thead className="border-b">
          <tr>
            {columns.map((column) => (
              <th key={column.label} scope="col" className={cn(HEAD, column.numeric ? 'text-right' : 'text-left')}>
                {column.label}
              </th>
            ))}
            {editable && (
              <th scope="col" className={HEAD}>
                <span className="sr-only">Remove</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
