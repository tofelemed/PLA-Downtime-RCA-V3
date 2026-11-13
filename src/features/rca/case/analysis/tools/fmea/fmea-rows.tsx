import { IconButton } from '@/features/ux-kit/icon-button';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ActionIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import type { FmeaField } from './fmea-fields';

const CELL = 'px-2 py-1.5 align-top text-sm';

export interface FmeaRowViewProps {
  testId: string;
  /** the row's number (the "#" column) */
  number: number;
  fields: readonly FmeaField[];
  /** the remove button's name and action; none on a read-only investigation */
  remove: { label: string; onRemove: () => void } | null;
}

/** One FMEA row of the table (from 640 px): the number, a cell per fact, the remove button while editable. */
export function FmeaTableRow({ testId, number, fields, remove }: FmeaRowViewProps) {
  const { number: format } = useNumberFormat();
  return (
    <tr className="border-b last:border-0" data-testid={testId}>
      <td className={cn(CELL, 'w-8 text-right tabular-nums text-muted-foreground')}>{format(number)}</td>
      {fields.map((field) => (
        <td key={field.key} className={cn(CELL, field.cell)} data-testid={field.testId}>
          {field.node}
        </td>
      ))}
      {remove && (
        <td className={cn(CELL, 'w-10')}>
          <IconButton icon={ActionIcon.delete} label={remove.label} onClick={remove.onRemove} />
        </td>
      )}
    </tr>
  );
}

/** One FMEA row below 640 px (ruling 29): each fact as a labelled field, every fact kept, the remove button last. */
export function FmeaStackedRow({ testId, fields, remove }: FmeaRowViewProps) {
  return (
    <li className="grid gap-3 border-t pt-3 first:border-t-0 first:pt-0" data-testid={testId}>
      {fields.map((field) => (
        <div key={field.key} className="min-w-0 space-y-1" data-testid={field.testId}>
          <p className="text-xs font-medium text-muted-foreground">{field.label}</p>
          <div className="break-words text-sm">{field.node}</div>
        </div>
      ))}
      {remove && (
        <div>
          <IconButton icon={ActionIcon.delete} label={remove.label} onClick={remove.onRemove} />
        </div>
      )}
    </li>
  );
}
