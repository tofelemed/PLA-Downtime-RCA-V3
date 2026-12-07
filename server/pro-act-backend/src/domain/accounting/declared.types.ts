import type { DeclaredFigures } from '../events/declared-figures';
import type { PeriodGrain } from '../cadence/period-grain';
import type { BoundedInterval } from '../time/interval-algebra';

/** OEE component a reason code charges in declared mode; null = the reason names no component. */
export type ReasonComponent = 'availability' | 'performance' | 'quality';

/**
 * Declared mode (D02): `eventId:reasonCodeId` (`reasonComponentKey`) → the OEE component that reason charges on
 * that event as of the event start (null = none, line kind `unaccounted_classified`).
 */
export type ReasonComponents = Readonly<Record<string, ReasonComponent | null>>;

/**
 * The `loss_accounting` policy fields the engine applies (absent = the computed engine, the behaviour of
 * every run before declared mode existed).
 */
export interface DeclaredEnginePolicy {
  /** `declared`: the plan ledger is the OT system's declared shortfall split by reason */
  lossBasis?: 'computed' | 'declared';
  /** declared mode: the target is the OT planned figure (`declared`) or the slice's plan target */
  targetSource?: 'plan' | 'declared';
  /** declared mode: price the recorded full stops at the planning rate as an information figure */
  stopsCrossCheck?: boolean;
  /** declared mode: |planned − actual − shortfall| above this flags `declared_identity_mismatch` */
  identityTolerance?: number;
}

/** The declared-mode fields of a loss event (absent on every event that is not a declared production loss). */
export interface DeclaredEventFields {
  /** declared mode: the figures of a `production_loss` event; absent / null for every other event */
  declaredFigures?: DeclaredFigures | null;
  investigationPending?: boolean;
  /** declared mode: when the event was recorded (the tie-break between duplicate declarations) */
  createdAt?: Date;
  /** I10 (P4 4.6): the operational date the event belongs to (the OT feed's, else the shift-instance rule) */
  productionDate?: string | null;
  /** I10: the shift the event names; null = a whole-day figure */
  shiftName?: string | null;
}

/** The period a declared production loss is matched to (I10): its date, shift and grain, and the date's windows. */
export interface DeclaredPeriodInput {
  localDate: string;
  shiftName: string | null;
  grain: PeriodGrain;
  /** the windows of the unit's current periods of that date, by start (A26) */
  dateWindows: readonly BoundedInterval[];
}

/** The declared-mode part of an engine input. */
export interface DeclaredAccountingInput {
  /** declared mode: OEE component of every (event, reason) pair as of the event start; absent = none */
  reasonComponents?: ReasonComponents;
  /** declared mode (D02): `eventId:reasonCodeId` of pairs whose code is not the plant's (flag reason_not_plant_code) */
  notPlantCodes?: readonly string[];
  /** declared mode: the period's date, shift and grain; absent = no declared event matches */
  period?: DeclaredPeriodInput;
}
