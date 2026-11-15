import { Link } from 'react-router-dom';
import type { AuditEntryView } from '@/api/v2/types/administration';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { AUDIT_ACTION_LABELS, auditEntityLabel, labelOf, resolvedActorText } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import type { AuditRecordLink } from '../model/audit-record-links';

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
  recordLink: (entry: AuditEntryView) => AuditRecordLink | null;
}

/** The action as one neutral classification badge with its word (R-1, ruling 7). */
export const actionBadge = (entry: Pick<AuditEntryView, 'action'>) => <StatusBadge tone="neutral">{actionLabel(entry.action)}</StatusBadge>;

/** "Task · UI review test task (page 28)": the record type, then its name when the server sends one (63.4). */
const recordText = (entry: AuditEntryView) => [entityLabel(entry.entityType), entry.recordName].filter(Boolean).join(' · ');

/**
 * The record's page with the exit glyph where it has one (Ask 63.1), else the record as text; never the id. In the
 * table a long name is cut to one line with the whole text on hover; a phone row lets it wrap.
 */
function recordCell(entry: AuditEntryView, link: AuditRecordLink | null, oneLine: boolean) {
  const text = recordText(entry);
  const words = (
    <span className={cn(oneLine && 'block min-w-0 max-w-xs truncate')} title={oneLine ? text : undefined}>
      {text}
    </span>
  );
  if (!link) return words;
  return (
    <Link
      to={link.to}
      className={cn('font-medium text-action-primary hover:underline', oneLine && 'inline-flex max-w-full items-center')}
      onClick={(event) => event.stopPropagation()}
    >
      {words}
      <ExitGlyph />
    </Link>
  );
}

/** One line, the full text on hover and for screen readers (design system §13 rule 15); empty when nothing is left. */
function summaryCell(entry: AuditEntryView) {
  const text = summaryRestOf(entry);
  if (!text) return null;
  return (
    <span className="line-clamp-1 max-w-md text-xs text-muted-foreground" title={text}>
      {text}
    </span>
  );
}

function stackedColumn({ formatDateTime, recordLink }: AuditColumnsOptions): DataTableColumn<AuditEntryView> {
  const cell = (entry: AuditEntryView) => {
    const rest = summaryRestOf(entry);
    return (
      <StackedCell
        testId="audit-stacked-row"
        lines={[
          { parts: [formatDateTime(entry.timestamp)], tone: 'muted', keepWhole: true },
          { parts: [resolvedActorText(entry.actorId, entry.actorName)], badge: actionBadge(entry), tone: 'strong' },
          { parts: [recordCell(entry, recordLink(entry), false)] },
          { parts: rest ? [rest] : [], tone: 'muted' },
        ]}
      />
    );
  };
  return { id: 'entry', header: 'Entry', cell };
}

/** Columns of the audit table (page 63 rulings 7, 8): Time · User · Action · Record · Summary · open; stacked on a phone. */
export function auditColumns(options: AuditColumnsOptions): ReadonlyArray<DataTableColumn<AuditEntryView>> {
  if (!options.wide) return [stackedColumn(options)];
  return [
    { id: 'time', header: 'Time', cell: (entry) => options.formatDateTime(entry.timestamp), nowrap: true },
    { id: 'user', header: 'User', cell: (entry) => resolvedActorText(entry.actorId, entry.actorName) },
    { id: 'action', header: 'Action', cell: actionBadge, nowrap: true },
    { id: 'entity', header: 'Record', cell: (entry) => recordCell(entry, options.recordLink(entry), true), nowrap: true },
    { id: 'summary', header: 'Summary', cell: summaryCell },
    {
      id: 'open',
      header: <span className="sr-only">Open</span>,
      headerLabel: 'Open',
      cell: () => <UiIcon.next aria-hidden="true" className="h-4 w-4 text-muted-foreground" />,
      width: '2.5rem',
    },
  ];
}
