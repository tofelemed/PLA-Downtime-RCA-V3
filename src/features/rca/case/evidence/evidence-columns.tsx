import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { evidenceTypeText } from '../../model/absence-words';
import { EVIDENCE_REQUEST_LABELS as REQ } from '../../model/evidence-request-labels';
import { DueDay, EvidenceStacked, VerifiedWord } from './evidence-cells';
import { RequestStatus } from './request-status';

export interface EvidenceColumnOptions {
  /** a due day in the short plant form ("18 Oct") */
  shortDay: (value: string | null) => string;
  /** when the fact was observed, in the short plant form ("18 Oct 08:40") */
  shortDateTime: (value: string | null) => string;
  userName: (id: string | null) => string;
  /** from 640 px every column; below it one stacked column (ruling 20) */
  wide: boolean;
}

const muted = (text: string) => <span className="text-muted-foreground">{text}</span>;

function wideColumns({ shortDay, shortDateTime, userName }: EvidenceColumnOptions): DataTableColumn<RcaEvidenceItem>[] {
  return [
    { id: 'title', header: 'Evidence', cell: (row) => <span className="line-clamp-2">{row.title}</span> },
    { id: 'type', header: 'Type', cell: (row) => evidenceTypeText(row.type), nowrap: true },
    { id: 'fiveP', header: '5P', cell: (row) => row.fiveP ?? muted('—'), nowrap: true },
    { id: 'observed', header: 'Observed', cell: (row) => (row.occurredAt ? shortDateTime(row.occurredAt) : muted('—')), nowrap: true },
    { id: 'verified', header: 'Verified', cell: (row) => <VerifiedWord item={row} />, nowrap: true },
    { id: 'assignee', header: REQ.requestedFrom, cell: (row) => (row.taskAssigneeId ? userName(row.taskAssigneeId) : muted('—')) },
    { id: 'due', header: REQ.due, cell: (row) => (row.taskDueDate ? <DueDay item={row} shortDay={shortDay} /> : muted('—')), nowrap: true },
    { id: 'status', header: REQ.request, cell: (row) => <RequestStatus item={row} />, nowrap: true },
    { id: 'files', header: 'Files', cell: (row) => row.attachments.length, align: 'right', nowrap: true },
  ];
}

/**
 * Columns of the evidence items (P03 §8 item 19): Evidence · Type · 5P · Observed · Verified · Requested from ·
 * Request due · Request (its status) · Files from 640 px, one value per cell; below it one column of stacked rows.
 */
export function evidenceColumns(options: EvidenceColumnOptions): DataTableColumn<RcaEvidenceItem>[] {
  if (options.wide) return wideColumns(options);
  return [{ id: 'title', header: 'Evidence', cell: (row) => <EvidenceStacked item={row} shortDay={options.shortDay} userName={options.userName} /> }];
}
