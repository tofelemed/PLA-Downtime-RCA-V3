/**
 * Month close view (backend `src/v2/close/month-close-v2.view.ts`, SME R1 / R4): a plant's financial month
 * with its working-day deadlines, prerequisites, sign-offs, materiality findings and history. Quantities
 * are decimal strings; dates are plant-local `YYYY-MM-DD`, instants ISO 8601 UTC.
 */
export type MonthCloseState = 'open' | 'quantities_closed' | 'finance_signed_off' | 'locked';

export type MonthCloseStep = 'close-quantities' | 'materiality-review' | 'finance-sign-off' | 'lock' | 'reopen';

export interface PersonRef {
  id: string;
  name: string | null;
}

export interface PendingPeriodView {
  periodId: string;
  unitId: string;
  unitName: string | null;
  localDate: string;
  shiftName: string | null;
  workflow: string;
  /** the plan the period page opens under, its unit's plan for a declared period (UI review 37.2); null when the unit has no plan, absent from older servers */
  planId?: string | null;
  /** owner D31 (UI review 37.6): counted by its declared run, which has no OT target, so it cannot be approved yet; absent from older servers */
  declaredTargetMissing?: boolean;
}

/** An ended production day with periods or scheduled shifts that no approved plan or declared run covers (information only). */
export interface UncoveredDayView {
  unitId: string;
  unitName: string | null;
  localDate: string;
  shifts: number;
}

/** A scheduled shift of the month that has no production period yet. */
export interface MissingPeriodView {
  unitId: string;
  unitName: string | null;
  localDate: string;
  shiftName: string;
  utcStart: string;
}

export interface OpenProposalView {
  proposalId: string;
  periodId: string;
  unitId: string;
  localDate: string;
  trigger: string;
  /** the plan the period page opens under, its unit's plan for a declared period (UI review 37.2); null when the unit has no plan */
  planId: string | null;
  /** SME R4: a manual correction's reason (null for a system proposal) */
  manualReason: string | null;
  createdAt: string;
}

export interface MonthCloseActionView {
  id: string;
  action: string;
  fromState: string;
  toState: string;
  actor: PersonRef | null;
  reason: string | null;
  detail: Record<string, unknown>;
  /** item 1.3: server-derived SuperAdmin self-decision (owner decision 2026-10-16); absent from older servers */
  selfDecided?: boolean;
  createdAt: string;
}

export interface MonthCloseView {
  monthKey: string;
  calendar: 'gregorian' | 'persian';
  firstDate: string;
  endDate: string;
  /** the month's last date */
  lastDate: string;
  previousMonthKey: string;
  nextMonthKey: string;
  state: MonthCloseState;
  rowVersion: number | null;
  policy: {
    id: string;
    version: number;
    quantitiesCloseWorkingDay: number;
    financeSignOffWorkingDay: number;
    weekendDays: number[];
    blockOnOpenProposals: boolean;
    requireCertifiedDays: boolean;
    materialityEnabled: boolean;
    materialityReviewerRoles: string[];
  };
  deadlines: {
    timezone: string;
    quantitiesDue: string;
    quantitiesDueAt: string;
    financeDue: string;
    financeDueAt: string;
    quantitiesOverdue: boolean;
    financeOverdue: boolean;
    holidays: string[];
  };
  signOffs: {
    quantitiesClosedBy: PersonRef | null;
    quantitiesClosedAt: string | null;
    materialityRequired: boolean;
    materialityReviewedBy: PersonRef | null;
    materialityReviewedAt: string | null;
    financeSignedOffBy: PersonRef | null;
    financeSignedOffAt: string | null;
    lockedBy: PersonRef | null;
    lockedAt: string | null;
  };
  prerequisites: {
    met: boolean;
    periods: number;
    approved: number;
    pendingCount: number;
    pending: PendingPeriodView[];
    /** scheduled shifts of the month without a production period yet (each blocks the close; list capped) */
    missingPeriodCount: number;
    missingPeriods: MissingPeriodView[];
    /** the month is over in the plant time zone (its last shift ended): closing quantities needs it */
    monthEnded: boolean;
    monthEndsAt: string;
    /** the month's first plant-local date has begun (absent from older servers) */
    monthStarted?: boolean;
    /** production days (unit × date) and the certified ones (owner decision: day certification) */
    days: number;
    certifiedDays: number;
    /** the days not certified yet, the server's count (UI review 37.8) */
    uncertifiedDayCount: number;
    uncertifiedDays: Array<{ unitId: string; unitName: string | null; localDate: string }>;
    openProposalCount: number;
    openProposals: OpenProposalView[];
    /** owner decisions 2026-10-19, D21, D31: ended days no approved plan or declared run covers — never counted above (absent from older servers) */
    uncoveredDayCount?: number;
    uncoveredDays?: UncoveredDayView[];
  };
  materiality: {
    findings: Array<{ uom: string; quantity: string; threshold: string }>;
    adjustmentTotals: Array<{ uom: string | null; quantity: string }>;
  };
  reopenCount: number;
  comment: string | null;
  history: MonthCloseActionView[];
  asOf: string;
}
