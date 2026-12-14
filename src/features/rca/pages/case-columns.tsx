import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { RcaCaseListItemView } from '@/api/v2/types/rca';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { PRIORITY_TONES, RCA_CASE_STATUS_TONES } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { StatusIcon } from '@/lib/icons';
import { ReevaluateBadge } from '../components/reevaluate-badge';
import { priorityLabel, statusLabel } from '../model/rca-labels';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

export interface CaseColumnContext {
  unitName: (id: string | null) => string;
  userName: (id: string | null) => string;
  shortDay: (value: string | null) => string;
  shortDateTime: (value: string | null) => string;
  /** the plant's digits for the action counts */
  number: (value: number) => string;
  prefetch: (id: string) => void;
  /** closed cases with an open "re-evaluate" recommendation (D-T3) */
  reevaluate: ReadonlySet<string>;
}

type Row = RcaCaseListItemView;
const mutedText = 'text-muted-foreground';

function titleCell(row: Row, context: CaseColumnContext): ReactNode {
  return (
    <span onMouseEnter={() => context.prefetch(row.id)}>
      {row.title}
    </span>
  );
}

/** The status in tone, glyph and word (ruling 10), and Re-evaluate on a closed case whose failure mode recurs. */
function statusCell(row: Row, context: CaseColumnContext): ReactNode {
  const tone = toneOf(RCA_CASE_STATUS_TONES, row.status ?? 'Draft');
  return (
    <span className="flex flex-wrap items-center gap-1">
      <StatusBadge tone={tone} icon={toneIcon(tone)}>{statusLabel(row.status)}</StatusBadge>
      {row.status === 'Closed' && context.reevaluate.has(row.id) && <ReevaluateBadge />}
    </span>
  );
}

/** One neutral classification badge (R-1); no priority reads "Not set" in the muted word (ruling 11). */
function priorityBadge(priority: string | null): ReactNode {
  const label = priorityLabel(priority);
  return <StatusBadge tone={toneOf(PRIORITY_TONES, priority)}>{priority ? label : <span className={mutedText}>{label}</span>}</StatusBadge>;
}

function triggerCell(row: Row, context: CaseColumnContext): ReactNode {
  if (!row.trigger) return <span className={mutedText}>No linked stop</span>;
  return (
    <Link className={LINK_CLASS} to={`/events/${encodeURIComponent(row.trigger.eventId)}`} data-testid="case-trigger">
      Stop {context.shortDateTime(row.trigger.startTime)}
    </Link>
  );
}

const NONE = <span className={mutedText}>—</span>;

/** "1 of 3" actions done (cancelled ones are not counted by the server); "—" without actions (owner P03 §10: one value per cell). */
function doneCell(row: Row, context: CaseColumnContext): ReactNode {
  if (row.actions.total === 0) return NONE;
  return <span data-testid="case-actions-done">{`${context.number(row.actions.done)} of ${context.number(row.actions.total)}`}</span>;
}

/** The overdue actions as a warning badge (ruling 12, I8: a warning, not an alarm); "—" when none. */
function overdueCell(row: Row, context: CaseColumnContext): ReactNode {
  if (row.actions.overdue === 0) return NONE;
  return (
    <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="case-actions-overdue">
      {context.number(row.actions.overdue)}
    </StatusBadge>
  );
}

const leadOf = (row: Row, context: CaseColumnContext): ReactNode => (row.teamLeadId ? context.userName(row.teamLeadId) : <span className={mutedText}>No lead</span>);

/** From 640 px: every column in decision order (ruling 24); only date form, badges and links changed. */
export function wideColumns(context: CaseColumnContext): DataTableColumn<Row>[] {
  return [
    { id: 'title', header: 'Investigation', cell: (row) => titleCell(row, context) },
    { id: 'status', header: 'Status', cell: (row) => statusCell(row, context), nowrap: true },
    { id: 'priority', header: 'Priority', cell: (row) => priorityBadge(row.priority), nowrap: true },
    { id: 'lead', header: 'Lead', cell: (row) => leadOf(row, context) },
    { id: 'unit', header: 'Unit', cell: (row) => context.unitName(row.unitId) },
    { id: 'trigger', header: 'Trigger', cell: (row) => triggerCell(row, context), nowrap: true },
    { id: 'done', header: 'Actions done', cell: (row) => doneCell(row, context), nowrap: true, align: 'right' },
    { id: 'overdue', header: 'Overdue actions', cell: (row) => overdueCell(row, context), nowrap: true, align: 'right' },
    { id: 'target', header: 'Target close', cell: (row) => context.shortDay(row.targetCloseDate), nowrap: true },
    { id: 'opened', header: 'Opened', cell: (row) => context.shortDay(row.createdAt), nowrap: true },
  ];
}

/** Line 4 of a stacked row: the actions done and overdue (or "No actions") and the target close day. */
function progressParts(row: Row, context: CaseColumnContext): ReactNode[] {
  const target = <span key="target">Target close {context.shortDay(row.targetCloseDate)}</span>;
  if (row.actions.total === 0) return [<span key="actions" className={mutedText}>No actions</span>, target];
  const done = <span key="done">Actions done {doneCell(row, context)}</span>;
  if (row.actions.overdue === 0) return [done, target];
  return [done, <span key="overdue" className="inline-flex items-center gap-1">Overdue {overdueCell(row, context)}</span>, target];
}

/** Below 640 px one investigation is five lines in decision order, every fact of the wide row kept (ruling 14, X16). */
function stackedCell(row: Row, context: CaseColumnContext): ReactNode {
  const badges = (
    <span className="inline-flex flex-wrap items-center gap-1">
      {statusCell(row, context)}
      {priorityBadge(row.priority)}
    </span>
  );
  const lead = row.teamLeadId ? `Lead ${context.userName(row.teamLeadId)}` : 'No lead';
  return (
    <StackedCell
      testId="case-stacked"
      lines={[
        { parts: [<span key="title">{titleCell(row, context)}</span>], tone: 'strong' },
        { parts: [], badge: badges },
        { parts: [lead, context.unitName(row.unitId)], tone: 'muted' },
        { parts: progressParts(row, context) },
        { parts: [<span key="trigger">{triggerCell(row, context)}</span>, `Opened ${context.shortDay(row.createdAt)}`], tone: 'muted', keepWhole: true },
      ]}
    />
  );
}

export function stackedColumns(context: CaseColumnContext): DataTableColumn<Row>[] {
  return [{ id: 'title', header: 'Investigation', cell: (row) => stackedCell(row, context) }];
}
