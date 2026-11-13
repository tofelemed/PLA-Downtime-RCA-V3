import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { evidenceTypeText } from '../../model/absence-words';
import { EVIDENCE_REQUEST_LABELS as REQ } from '../../model/evidence-request-labels';
import { ClassBadge, DueDay, EvidenceStacked, VerifiedWord } from './evidence-cells';
import { RequestStatus } from './request-status';

export interface EvidenceColumnOptions {
  /** a due day in the short plant form ("18 Oct") */
  shortDay: (value: string | null) => string;
  userName: (id: string | null) => string;
  /** from 640 px every column; below it one stacked column (ruling 20) */
  wide: boolean;
}

function wideColumns({ shortDay, userName }: EvidenceColumnOptions): DataTableColumn<RcaEvidenceItem>[] {
  return [
    { id: 'title', header: 'Evidence', cell: (row) => <span className="font-medium">{row.title}</span> },
    { id: 'type', header: 'Type', cell: (row) => evidenceTypeText(row.type), nowrap: true },
    { id: 'fiveP', header: '5P', cell: (row) => (row.fiveP ? <ClassBadge value={row.fiveP} /> : '—'), nowrap: true },
    { id: 'task', header: REQ.request, cell: (row) => <span className="line-clamp-2">{row.task ?? '—'}</span> },
    { id: 'assignee', header: REQ.requestedFrom, cell: (row) => (row.taskAssigneeId ? userName(row.taskAssigneeId) : '—') },
    { id: 'due', header: REQ.due, cell: (row) => <DueDay item={row} shortDay={shortDay} />, nowrap: true },
    { id: 'status', header: REQ.status, cell: (row) => <RequestStatus item={row} />, nowrap: true },
    { id: 'verified', header: 'Verified', cell: (row) => <VerifiedWord item={row} />, nowrap: true },
    { id: 'files', header: 'Files', cell: (row) => row.attachments.length, align: 'right', nowrap: true },
  ];
}

/**
 * Columns of the evidence list (page 19 rulings 19, 20; Ask 4): Evidence · Type · 5P · Request · Requested from ·
 * Request due · Request status · Verified · Files from 640 px; below it one column of stacked rows with every fact.
 */
export function evidenceColumns(options: EvidenceColumnOptions): DataTableColumn<RcaEvidenceItem>[] {
  if (options.wide) return wideColumns(options);
  return [{ id: 'title', header: 'Evidence', cell: (row) => <EvidenceStacked item={row} shortDay={options.shortDay} userName={options.userName} /> }];
}
