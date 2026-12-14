import type { RcaHistoryEntryView } from '@/api/v2/types/rca-history';
import { TableCell, TableRow } from '@/components/ui/table';
import { StackedCell } from '@/features/ux-kit/data-table';
import { fieldChangeText } from '../../model/history-item-changes';
import { historyActionLabel, historyActor, historyFieldLabel, historyLinkText, historyValueLines, visibleChangedFields, type HistoryResolvers } from '../../model/history-entry';
import { CASE_CELL } from '../components/case-record-table';

export interface HistoryEntryItemProps {
  entry: RcaHistoryEntryView;
  resolve: HistoryResolvers;
  /** the entry's time in the short plant form */
  when: string;
  /** below 640 px: one cell, "when · by" first, then the change (ruling 42, X16) */
  stacked?: boolean;
}

/** What changed in words: the action, the before → after values, the other changed fields and the reason. */
function ChangeText({ entry, resolve }: Pick<HistoryEntryItemProps, 'entry' | 'resolve'>) {
  const lines = historyValueLines(entry, resolve);
  const linked = historyLinkText(entry, resolve);
  const shown = new Set(lines.map((line) => line.field.replace(/Length$/, '')));
  const others = linked ? [] : visibleChangedFields(entry.changedFields).filter((field) => !shown.has(field));
  return (
    <>
      <p className="font-medium" data-testid="history-action">
        {historyActionLabel(entry.action)}
        {linked && <span className="font-normal" data-testid="history-link">{` · ${linked}`}</span>}
      </p>
      {lines.length > 0 && (
        <ul className="space-y-0.5" aria-label="Values changed">
          {lines.map((line) => (
            <li key={line.field} data-testid="history-value">
              {line.text ?? `${line.label}: ${line.from} → ${line.to}`}
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <p className="text-muted-foreground" data-testid="history-fields">
          Changed: {others.map((field) => fieldChangeText(entry, field, historyFieldLabel(field))).join(' · ')}
        </p>
      )}
      {entry.reason && (
        <p className="max-w-[75ch] whitespace-pre-wrap" data-testid="history-reason">
          Reason: {entry.reason}
        </p>
      )}
    </>
  );
}

/** One history row: when, who, and what in words — the changed fields, before → after values and the reason. */
export function HistoryEntryItem({ entry, resolve, when, stacked = false }: HistoryEntryItemProps) {
  const time = <time dateTime={entry.at}>{when}</time>;
  if (stacked) {
    return (
      <TableRow data-testid="history-entry" data-action={entry.action}>
        <TableCell className={`${CASE_CELL} space-y-0.5`}>
          <StackedCell lines={[{ parts: [time, <span key="by" data-testid="history-actor">{historyActor(entry)}</span>], tone: 'muted', keepWhole: true, testId: 'history-when-by' }]} />
          <ChangeText entry={entry} resolve={resolve} />
        </TableCell>
      </TableRow>
    );
  }
  return (
    <TableRow data-testid="history-entry" data-action={entry.action}>
      <TableCell className={`${CASE_CELL} whitespace-nowrap text-muted-foreground`}>{time}</TableCell>
      <TableCell className={CASE_CELL} data-testid="history-actor">
        {historyActor(entry)}
      </TableCell>
      <TableCell className={`${CASE_CELL} space-y-0.5`}>
        <ChangeText entry={entry} resolve={resolve} />
      </TableCell>
    </TableRow>
  );
}
