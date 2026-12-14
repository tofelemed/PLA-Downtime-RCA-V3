import type { AuditEntryView } from '@/api/v2/types/administration';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { AUDIT_ACTION_LABELS, auditEntityLabel, labelOf, resolvedActorText } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { cn } from '@/lib/utils';

const NOT_RECORDED = 'Not recorded';

/** The action word of an entry (`CREATE` → "Created"; client actions like `UPDATE_USER` → "User changed"). */
export const actionLabel = (action: string) => labelOf(AUDIT_ACTION_LABELS, action);
/** The record type in the singular ("Production period", UI review 63.8). */
export const entityLabel = (entityType: string) => auditEntityLabel(entityType);
/** An entry's whole summary, or the absence word (page 63 ruling 7): the entry page keeps every fact. */
export const summaryOf = (entry: Pick<AuditEntryView, 'message'>) => entry.message ?? NOT_RECORDED;
/**
 * What the list's Summary adds to the Action and the Record (UI review 63.4): the server's rest of the summary, the
 * absence word when nothing was recorded, else nothing (the other columns said it all).
 */
export const summaryRestOf = (entry: Pick<AuditEntryView, 'message' | 'summaryRest'>): string | null => (entry.message === null ? NOT_RECORDED : entry.summaryRest);

export interface AuditColumnsOptions {
  /** the full plant date and time (an audit trail keeps the full date) */
  formatDateTime: (iso: string) => string;
  /** from 640 px a table; below, one stacked column (ruling 8) */
  wide: boolean;
}

/** The action as one neutral classification badge with its word (R-1, ruling 7). */
export const actionBadge = (entry: Pick<AuditEntryView, 'action'>) => <StatusBadge tone="neutral">{actionLabel(entry.action)}</StatusBadge>;

/** One line, the full text on hover and for screen readers (design system §13 rule 15); empty when nothing is left. */
function oneLine(text: string | null, className: string) {
  if (!text) return null;
  return (
    <span className={cn('block min-w-0 truncate', className)} title={text}>
      {text}
    </span>
  );
}

function stackedColumn({ formatDateTime }: AuditColumnsOptions): DataTableColumn<AuditEntryView> {
  const cell = (entry: AuditEntryView) => {
    const rest = summaryRestOf(entry);
    return (
      <StackedCell
        testId="audit-stacked-row"
        lines={[
          { parts: [formatDateTime(entry.timestamp)], tone: 'muted', keepWhole: true },
          { parts: [resolvedActorText(entry.actorId, entry.actorName)], badge: actionBadge(entry), tone: 'strong' },
          { parts: [entityLabel(entry.entityType), ...(entry.recordName ? [entry.recordName] : [])] },
          { parts: rest ? [rest] : [], tone: 'muted' },
        ]}
      />
    );
  };
  return { id: 'entry', header: 'Entry', cell };
}

/**
 * Columns of the audit table (owner 14 Dec 2026: one value per cell, the whole row opens the entry): Time · User ·
 * Action · Record type · Record · Summary; stacked on a phone. The record's own page opens from the entry.
 */
export function auditColumns(options: AuditColumnsOptions): ReadonlyArray<DataTableColumn<AuditEntryView>> {
  if (!options.wide) return [stackedColumn(options)];
  return [
    { id: 'time', header: 'Time', cell: (entry) => options.formatDateTime(entry.timestamp), nowrap: true },
    { id: 'user', header: 'User', cell: (entry) => resolvedActorText(entry.actorId, entry.actorName), nowrap: true },
    { id: 'action', header: 'Action', cell: actionBadge, nowrap: true },
    { id: 'entity', header: 'Record type', cell: (entry) => entityLabel(entry.entityType), nowrap: true },
    { id: 'record', header: 'Record', cell: (entry) => oneLine(entry.recordName, 'max-w-xs') },
    { id: 'summary', header: 'Summary', cell: (entry) => oneLine(summaryRestOf(entry), 'max-w-md text-muted-foreground') },
  ];
}
