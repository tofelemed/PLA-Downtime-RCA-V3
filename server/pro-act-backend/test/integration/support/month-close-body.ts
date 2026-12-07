/** The v2 month close view as the month close integration specs read it. */
export interface MonthCloseBody {
  monthKey: string;
  calendar: string;
  firstDate: string;
  endDate: string;
  previousMonthKey: string;
  nextMonthKey: string;
  state: string;
  policy: { version: number; weekendDays: number[] };
  deadlines: {
    quantitiesDue: string;
    financeDue: string;
    quantitiesDueAt: string;
  };
  signOffs: {
    quantitiesClosedBy: { id: string } | null;
    financeSignedOffBy: { id: string } | null;
    materialityRequired: boolean;
    materialityReviewedBy: { id: string } | null;
    lockedBy: { id: string } | null;
  };
  prerequisites: {
    met: boolean;
    days: number;
    certifiedDays: number;
    periods: number;
    approved: number;
    pendingCount: number;
    pending: Array<{ periodId: string; workflow: string }>;
    missingPeriodCount: number;
    uncoveredDayCount: number;
    uncoveredDays: Array<{ unitName: string | null; shifts: number }>;
    monthEnded: boolean;
    monthEndsAt: string;
    monthStarted: boolean;
    openProposalCount: number;
  };
  materiality: {
    findings: Array<{ uom: string; quantity: string }>;
    adjustmentTotals: Array<{ uom: string; quantity: string }>;
  };
  history: Array<{ action: string; fromState: string; toState: string }>;
}
