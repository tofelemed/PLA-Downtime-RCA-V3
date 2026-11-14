import { Link } from 'react-router-dom';
import type { AuditEntryView } from '@/api/v2/types/administration';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, labelOf, resolvedActorText } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { UiIcon } from '@/lib/icons';
import type { AuditRecordLink } from '../model/audit-record-links';

/** The action word of an entry (`CREATE` → "Created"; client actions like `UPDATE_USER` → "User changed"). */
export const actionLabel = (action: string) => labelOf(AUDIT_ACTION_LABELS, action);
export const entityLabel = (entityType: string) => labelOf(AUDIT_ENTITY_LABELS, entityType);
/** An entry's summary, or the absence word (page 63 ruling 7). */
export const summaryOf = (entry: Pick<AuditEntryView, 'message'>) => entry.message ?? 'Not recorded';

export interface AuditColumnsOptions {
  /** the full plant date and time (an audit trail keeps the full date) */
  formatDateTime: (iso: string) => string;
  /** from 640 px a table; below, one stacked column (ruling 8) */
  wide: boolean;
  recordLink: (entry: AuditEntryView) => AuditRecordLink | null;
}

/** The action as one neutral classification badge with its word (R-1, ruling 7). */
const actionBadge = (entry: AuditEntryView) => <StatusBadge tone="neutral">{actionLabel(entry.action)}</StatusBadge>;

/** The record's page with the exit glyph where it has one (Ask 63.1), else the record type as text; never the id. */
function recordCell(entry: AuditEntryView, link: AuditRecordLink | null) {
  if (!link) return entityLabel(entry.entityType);
  return (
    <Link to={link.to} className="font-medium text-action-primary hover:underline" onClick={(event) => event.stopPropagation()}>
      {link.label}
      <ExitGlyph />
    </Link>
  );
}

/** One line, the full text on hover and for screen readers (design system §13 rule 15). */
const summaryCell = (entry: AuditEntryView) => (
  <span className="line-clamp-1 max-w-md text-xs text-muted-foreground" title={summaryOf(entry)}>
    {summaryOf(entry)}
  </span>
);

function stackedColumn({ formatDateTime, recordLink }: AuditColumnsOptions): DataTableColumn<AuditEntryView> {
  const cell = (entry: AuditEntryView) => (
    <StackedCell
      testId="audit-stacked-row"
      lines={[
        { parts: [formatDateTime(entry.timestamp)], tone: 'muted', keepWhole: true },
        { parts: [resolvedActorText(entry.actorId, entry.actorName)], badge: actionBadge(entry), tone: 'strong' },
        { parts: [recordCell(entry, recordLink(entry))] },
        { parts: [summaryOf(entry)], tone: 'muted' },
      ]}
    />
  );
  return { id: 'entry', header: 'Entry', cell };
}

/** Columns of the audit table (page 63 rulings 7, 8): Time · User · Action · Record · Summary · open; stacked on a phone. */
export function auditColumns(options: AuditColumnsOptions): ReadonlyArray<DataTableColumn<AuditEntryView>> {
  if (!options.wide) return [stackedColumn(options)];
  return [
    { id: 'time', header: 'Time', cell: (entry) => options.formatDateTime(entry.timestamp), nowrap: true },
    { id: 'user', header: 'User', cell: (entry) => resolvedActorText(entry.actorId, entry.actorName) },
    { id: 'action', header: 'Action', cell: actionBadge, nowrap: true },
    { id: 'entity', header: 'Record', cell: (entry) => recordCell(entry, options.recordLink(entry)), nowrap: true },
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
