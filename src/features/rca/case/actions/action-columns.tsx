import type { ReactNode } from 'react';
import type { RcaActionView } from '@/api/v2/types/rca';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_ACTION_TYPE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { ActionOverdueBadge } from '../../actions/action-meta';
import { ActionStatusCell } from '../../actions/action-status-cell';
import { ActionVerdictBadge } from '../../actions/action-verdict-badge';
import type { ActionStatus } from '../../model/action-queue-filters';
import { NO_VERDICT, verificationShortLabel } from '../../model/action-verification';

type Row = RcaActionView;

export interface ActionColumnContext {
  owner: (id: string) => string;
  /** the short plant day ("19 Oct") */
  day: (value: string | null) => string;
  onStatus: (action: Row, status: ActionStatus) => void;
}

const muted = (text: string): ReactNode => <span className="text-muted-foreground">{text}</span>;

function DueCell({ action, day }: { action: Row; day: ActionColumnContext['day'] }) {
  if (!action.dueDate) return muted('No due date');
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {day(action.dueDate)}
      <ActionOverdueBadge action={action} />
    </span>
  );
}

/**
 * The investigation's actions as one table (P03 D9): Action · Type · Owner · Due · Status · Verification · Verdict, one
 * value per cell, absence in words; the status is the row's own select for those who may change it.
 */
export function actionColumns({ owner, day, onStatus }: ActionColumnContext): DataTableColumn<Row>[] {
  return [
    { id: 'title', header: 'Action', cell: (row) => <span>{row.title}</span> },
    { id: 'type', header: 'Type', cell: (row) => (row.actionType ? labelOf(RCA_ACTION_TYPE_LABELS, row.actionType) : muted('Not chosen')), nowrap: true },
    { id: 'owner', header: 'Owner', cell: (row) => (row.ownerId ? owner(row.ownerId) : muted('No owner')), nowrap: true },
    { id: 'due', header: 'Due', cell: (row) => <DueCell action={row} day={day} />, nowrap: true },
    { id: 'status', header: 'Status', cell: (row) => <ActionStatusCell action={row} onChange={onStatus} />, nowrap: true },
    { id: 'verification', header: 'Verification', cell: (row) => <span data-testid="verification-status">{verificationShortLabel(row.verificationStatus)}</span>, nowrap: true },
    { id: 'verdict', header: 'Verdict', cell: (row) => (row.verdict ? <ActionVerdictBadge verdict={row.verdict} /> : muted(NO_VERDICT)), nowrap: true },
  ];
}
