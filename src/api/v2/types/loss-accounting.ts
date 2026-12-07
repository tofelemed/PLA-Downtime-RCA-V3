import type { components } from '../schema';
import type { SourceAuthorityVersionState } from './source-authority';

/**
 * Loss accounting versions (backend `src/v2/loss-accounting/loss-accounting-v2.view.ts`, declared mode): how losses
 * are accounted (computed from the plan or declared by OT). A unit is declared only where its PLA cadence row applies,
 * which also cuts its periods per shift or per day (P4). Versions are maker-checker like source authority: a draft
 * applies only once production accounting approves it.
 */
export type LossGrain = 'shift' | 'day';
export type LossBasis = 'computed' | 'declared';
export type LossTargetSource = 'plan' | 'declared';
export type LossAccountingVersionState = SourceAuthorityVersionState;

/** No day start (Task 1.5), no grain and no accounting unit (P4: the per-unit PLA cadence owns both). */
export interface LossAccountingPolicyView {
  lossBasis: LossBasis;
  targetSource: LossTargetSource;
  /** declared mode: the product the figures are booked to when several run and no plan covers the day */
  accountingProductId: string | null;
  stopsCrossCheck: boolean;
  /** >= 0, in the event's unit of measure */
  identityTolerance: number;
}

/** A unit's loss basis and period grain on an operational date (from its PLA cadence row). */
export interface LossAccountingUnitView {
  unitId: string;
  date: string;
  lossBasis: LossBasis;
  grain: LossGrain;
  /** null = no PLA cadence row: per shift, computed */
  cadenceRowId: string | null;
}

/** `GET /loss-accounting?unitId=&date=`: the version in force for a unit (its own, else plant-wide). */
export interface LossAccountingInForceView {
  policyId: string;
  version: number;
  unitId: string | null;
  effectiveFrom: string;
  notes: string | null;
  policy: LossAccountingPolicyView;
  /** with `unitId`: the unit on the date; null without one or when the plant has no published calendar */
  unit: LossAccountingUnitView | null;
  /** some unit of the plant is declared on the date */
  anyDeclared: boolean;
}

/** `GET /loss-accounting/versions` item. */
export interface LossAccountingVersionView {
  id: string;
  version: number;
  /** null = plant-wide */
  unitId: string | null;
  state: LossAccountingVersionState;
  inForce: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  basedOnId: string | null;
  createdBy: string | null;
  createdAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  selfDecided: boolean;
  notes: string | null;
  requestedEffectiveFrom: string | null;
  backdateReason: string | null;
  policy: LossAccountingPolicyView;
}

/** `POST /loss-accounting/versions` (LossAccountingVersionDto): every field optional, a missing one is kept. */
export type LossAccountingDraftBody = Omit<components['schemas']['LossAccountingVersionDto'], 'accountingProductId'> & {
  accountingProductId?: string | null;
};

export interface LossAccountingDecisionInput {
  id: string;
  decision: 'approve' | 'reject';
  reason?: string;
}
