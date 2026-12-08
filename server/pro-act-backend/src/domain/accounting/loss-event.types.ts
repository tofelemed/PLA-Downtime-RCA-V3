import { ReasonWeight } from '../events/reason-weights';
import { DeclaredEventFields } from './declared.types';

/** Loss events and transition standards of the accounting engine (moved out of accounting.types.ts, 5.4). */

export type LossEventType =
  | 'downtime'
  | 'slowdown'
  | 'quality_loss'
  | 'grade_transition'
  /** declared mode: the OT system's shortfall over the accounting period (no stop, no rate) */
  | 'production_loss';

/** The product change a `grade_transition` event records (directional: from → to). */
export interface GradeChange {
  fromProductId: string;
  toProductId: string;
  /** SME E1: catalyst family of the change (event, else unknown); absent / null = not recorded */
  catalystFamily?: string | null;
  /** SME E1: operating mode of the change (event, else the production context's profile mode) */
  operatingMode?: string | null;
}

/**
 * An approved, effective-dated entry of the unit's transition matrix (SME E1): the reference duration
 * of one directional product change and, optionally, the reference off-grade quantity it makes.
 */
export interface TransitionStandard {
  id: string;
  fromProductId: string;
  toProductId: string;
  referenceSeconds: string;
  referenceOffgradeQuantity: string | null;
  /** 5.4 (P04): unit of the reference off-grade quantity; null = not recorded (counts as different) */
  offgradeUom: string | null;
  /** SME E1: catalyst family the entry applies to; absent / null = any */
  catalystFamily?: string | null;
  /** SME E1: operating mode the entry applies to; absent / null = any */
  operatingMode?: string | null;
  from: Date;
  to: Date | null;
}

/** A loss-explaining event revision effective at run time (evidence of ACC05). */
export interface LossEvent extends DeclaredEventFields {
  eventId: string;
  /** `event_revisions.id` of the latest revision; null for events that never had one */
  revisionId: string | null;
  revision: number | null;
  occurrenceId: string;
  physicalType: LossEventType;
  start: Date;
  end: Date | null;
  scheduleClass: string;
  oeeComponent: string;
  impactMode: string;
  impactFraction: string | null;
  quantity: string | null;
  /** 5.4 (P04): unit of `quantity`; absent / null = not recorded */
  quantityUom?: string | null;
  reasonCodeId: string | null;
  impactCodeId: string | null;
  failureMode: string | null;
  /** asset of the event (plan 2.7 breakdowns); absent in 2.5 fixtures */
  assetId?: string | null;
  /**
   * SME D4: approved end of a planned stop's window, frozen before the work; time after it is an unplanned
   * extension of the same stop (maintenance overrun). Null = no approved window recorded.
   */
  plannedEnd?: Date | null;
  /** LA-08: products of a `grade_transition` event; absent / null for every other event */
  transition?: GradeChange | null;
  /** SME Q10: the stop this ramp-up / startup-quality event recovers from (its lines name that stop) */
  recoveryOfEventId?: string | null;
  /** SME D6: asset type of the event's asset (micro-stop threshold per asset class); absent in older fixtures */
  assetClass?: string | null;
  /** SME D6: code of the reason (a trip reason is never a micro-stop) */
  reasonCode?: string | null;
  /** SME D8: failure severity (a functional failure is never a micro-stop) */
  failureSeverity?: string | null;
  /** SME E3: disposition class of a `quality_loss` event (downgrade / scrap / rework); absent = none */
  dispositionClass?: string | null;
  /** SME E6: the stream the event happened on; null / absent = the whole unit (every stream) */
  streamId?: string | null;
  /** SME E2: set on derived starvation — the upstream unit whose stop it propagates (the cause is that stop) */
  starvedFrom?: string | null;
  /** F05 (7.7b): line flags a derived starvation piece carries (`buffer_refill_unknown`) */
  starvationFlags?: readonly string[];
  /** D-T5: the reasons a coder split the stop across (Σ weight = 1); absent / null = `reasonCodeId` alone */
  reasonWeights?: readonly ReasonWeight[] | null;
  /** D-T5: set on the per-reason part of a weighted stop (`splitByReasons`): its reason and weight */
  weightedReason?: ReasonWeight | null;
  /** O4 (5.6): `classification_basis` has an `oeeComponent` entry (a rule, a code default or a user set it) */
  componentCoded?: boolean;
}
