import type {
  CadencePreview,
  CadenceRowState,
  UnitPeriodGrain,
} from '../../cadence/entities/unit-period-grain.entity';
import type {
  CadenceRebuildJob,
  CadenceRebuildJobState,
} from '../../cadence/entities/cadence-rebuild-job.entity';
import type { PeriodGrain } from '../../domain/cadence/period-grain';

export type CadencePreviewV2View = CadencePreview;

/** What an approved request rebuilt (Task 4.5); null until then. */
export interface CadenceRebuildV2View {
  fromDate: string;
  toDate: string | null;
  retiredPeriods: number;
  createdPeriods: number;
  keptDates: string[];
}

/** A queued cadence approval (P7 perf C): its state, then what it rebuilt or why it was refused. */
export interface CadenceRebuildJobV2View {
  id: string;
  requestId: string;
  unitId: string;
  state: CadenceRebuildJobState;
  result: CadenceRebuildV2View | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface UnitPeriodGrainV2View {
  id: string;
  unitId: string;
  fromDate: string;
  grain: PeriodGrain;
  reason: string;
  requestId: string;
  untilDate: string | null;
  state: CadenceRowState;
  reviewItemId: string | null;
  createdBy: string | null;
  createdAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  /** on a request's first row; null on the others */
  preview: CadencePreviewV2View | null;
}

export interface UnitCadenceRequestV2View {
  requestId: string;
  unitId: string;
  state: 'proposed' | 'approved' | 'rejected';
  rows: UnitPeriodGrainV2View[];
  preview: CadencePreviewV2View;
  rebuild: CadenceRebuildV2View | null;
}

const iso = (value: Date | null) =>
  value ? new Date(value).toISOString() : null;

export function toUnitPeriodGrainView(
  row: UnitPeriodGrain,
): UnitPeriodGrainV2View {
  return {
    id: row.id,
    unitId: row.unitId,
    fromDate: row.fromDate,
    grain: row.grain,
    reason: row.reason,
    requestId: row.requestId,
    untilDate: row.untilDate,
    state: row.state,
    reviewItemId: row.reviewItemId,
    createdBy: row.createdBy,
    createdAt: new Date(row.createdAt).toISOString(),
    approvedBy: row.approvedBy,
    approvedAt: iso(row.approvedAt),
    rejectedBy: row.rejectedBy,
    rejectedAt: iso(row.rejectedAt),
    rejectionReason: row.rejectionReason,
    preview: row.preview,
  };
}

/** A request's rows in date order; its state is its first row's, its preview the one stored at request time. */
export function toUnitCadenceRequestView(
  rows: readonly UnitPeriodGrain[],
  preview: CadencePreviewV2View,
  rebuild: CadenceRebuildV2View | null = null,
): UnitCadenceRequestV2View {
  const ordered = [...rows].sort((a, b) =>
    a.fromDate.localeCompare(b.fromDate),
  );
  const first = ordered[0];
  return {
    requestId: first.requestId,
    unitId: first.unitId,
    state: first.state === 'superseded' ? 'approved' : first.state,
    rows: ordered.map(toUnitPeriodGrainView),
    preview,
    rebuild,
  };
}

export function toCadenceRebuildJobView(
  job: CadenceRebuildJob,
): CadenceRebuildJobV2View {
  return {
    id: job.id,
    requestId: job.requestId,
    unitId: job.unitId,
    state: job.state,
    result: job.result,
    errorCode: job.errorCode,
    errorMessage: job.errorMessage,
    createdAt: new Date(job.createdAt).toISOString(),
    finishedAt: iso(job.finishedAt),
  };
}
