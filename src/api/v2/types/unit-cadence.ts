/** Per-unit PLA cadence (P4 4.2a): wire types of `/v2/unit-period-grains`. */
export type PeriodGrain = 'shift' | 'day';
export type CadenceRowState = 'proposed' | 'approved' | 'rejected' | 'superseded';

/** What a request would rebuild, stored at request time (A22). */
export interface CadencePreviewView {
  fromDate: string;
  toDate: string | null;
  currentPeriods: number;
  openRevisions: number;
}

export interface CadenceRebuildView {
  fromDate: string;
  toDate: string | null;
  retiredPeriods: number;
  createdPeriods: number;
  keptDates: string[];
}

export interface UnitPeriodGrainView {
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
  preview: CadencePreviewView | null;
}

export interface UnitCadenceRequestView {
  requestId: string;
  unitId: string;
  state: 'proposed' | 'approved' | 'rejected';
  rows: UnitPeriodGrainView[];
  preview: CadencePreviewView;
  rebuild: CadenceRebuildView | null;
}

/** Body of POST /unit-period-grains: exactly the server DTO's keys. */
export interface CreateUnitCadenceBody {
  unitId: string;
  fromDate: string;
  grain: PeriodGrain;
  reason: string;
  untilDate?: string;
  reviewItemId?: string;
}

/** A decision on a request, addressed by its request id. */
export interface CadenceDecisionInput {
  requestId: string;
  action: 'approve' | 'reject';
  reason?: string;
}
