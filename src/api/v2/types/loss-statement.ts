import type { LossBasis } from './loss-accounting';

/**
 * Task 13 (owner requirement, 27 Oct 2026): the loss accounting statement of a period, a day or a window,
 * decimal strings computed by the server (backend `src/v2/loss-statement/loss-statement.ts`). Identity:
 * `shortfall = netAccounted + toleranceAdjustment + unaccounted`, `netAccounted = grossAttributed − recovery`.
 */
export interface LossStatementView {
  planned: string | null;
  actual: string | null;
  shortfall: string | null;
  availability: string;
  performance: string;
  quality: string;
  /** 5.1: grade-change time and off-grade within the approved standard */
  transitionWithinStandard: string;
  /** 5.1: grade-change time and off-grade beyond the approved standard */
  transitionOverStandard: string;
  /** 5.6 (O2): plan time idle for lack of demand (stops coded idle); not an equipment loss */
  idleNoDemand: string;
  /** transitionWithinStandard + transitionOverStandard (kept for the identity; not a statement row) */
  transitionExcess: string;
  unaccountedClassified: string;
  grossAttributed: string;
  /** verified recovery, a positive figure (shown with a minus sign) */
  recovery: string;
  /** false while a declared recovery share's event coding is not verified ("Recovery (unverified)") */
  recoveryVerified: boolean;
  netAccounted: string;
  toleranceAdjustment: string;
  unaccounted: string | null;
  uom: string | null;
  revisionState: 'approved' | 'provisional';
}

/** One row of the statement report: a period (a day, or a shift grouped under its day). */
export interface LossStatementRowView {
  periodId: string;
  planId: string | null;
  unitId: string;
  unitName: string | null;
  localDate: string;
  shiftName: string | null;
  grain: 'day' | 'shift';
  basis: LossBasis | null;
  revisionState: 'approved' | 'provisional' | null;
  statement: LossStatementView | null;
}

/**
 * F01 (5.7a, decision 19): the units a report's totals sum (`flagged` = those that count in the plant total;
 * `all_selected` = one unit or none flagged: every selected unit) and the units left out (their losses are counted
 * downstream). `countedFeedsCounted` (S-c): counted units that feed another counted unit, so a loss may count twice.
 */
export interface PlantTotalV2View {
  countedUnitIds: string[];
  leftOutUnitIds: string[];
  basis: 'flagged' | 'all_selected';
  countedFeedsCounted: string[];
  /** left-out units upstream of a counted unit in the flow map (their losses show downstream); absent on older servers */
  upstreamUnitIds?: string[];
}

/** `GET /v2/reports/loss-statement` data. */
export interface LossStatementReportView {
  /** page one only (null when a cursor was sent, or no complete period / mixed units); sums the plant-total units */
  total: (LossStatementView & { plantTotal?: PlantTotalV2View }) | null;
  /** page one only (null on later pages) */
  incomplete: number | null;
  /** P4 4.8: the grain of the window's periods; `mixed` across a cadence switch; null without any; every page */
  grain?: 'shift' | 'day' | 'mixed' | null;
  items: LossStatementRowView[];
  nextCursor: string | null;
}

/** The day's statement on the production day view (`accounting`). */
export interface DayStatementView {
  statement: LossStatementView | null;
  incomplete: number;
}
