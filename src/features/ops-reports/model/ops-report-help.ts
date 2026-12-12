import { OEE_FORMULA, type ReportHelpEntry } from '@/features/pla-analytics/reports/report-help';

/**
 * The "?" of the operating reports' cards (R1–R12; owner P01 D4, 13 Dec 2026): the formula and at most one hard rule,
 * only on cards whose figures are worked out. Tables of events, lists and status cards have none.
 */
export const OPS_REPORT_HELP = {
  dailyOee: { formula: OEE_FORMULA },
  production: {
    formula: [
      'Plan attainment = Actual ÷ Plan',
      'Off-grade = Downgrade + Transition off-grade + Scrap + Rework + Unclassified rejects',
      'Prime yield = Prime ÷ Gross output',
      'Capacity = Approved sustained rate × Scheduled time',
    ],
  },
  transitionPairs: {
    formula: ['Excess = Duration − Standard', 'Mean excess = mean Excess of the ended transitions'],
    rule: 'Each transition is measured against the standard the calculation applied.',
  },
  transitionList: {
    formula: ['Against standard = Duration − Standard'],
    rule: 'Each transition is measured against the standard the calculation applied.',
  },
  primeYield: { formula: ['Prime yield = Prime ÷ Gross output'] },
  rateLoss: {
    formula: ['Equivalent downtime = Output lost to slowdowns ÷ Reference rate', 'Performance = Output ÷ (Reference rate × Run time)'],
    rule: 'Equivalent downtime is never added to stopped time.',
  },
  planAdherence: {
    formula: ['Attainment = Actual ÷ Plan', 'Volume adherence = Σ min(Actual, Plan) per day ÷ Σ Plan', 'Day adherence = Ran as planned ÷ Planned days'],
    rule: "One day's overproduction never makes up for another day's shortfall.",
  },
  compliance: {
    formula: ['Coding delay = First coding with a reason − Stop end', 'Downtime coded = Coded downtime ÷ Downtime', 'Known state = Time in a known equipment state ÷ Time'],
    rule: 'A stop belongs to the crew and shift holding its start.',
  },
  reliabilityMtbf: {
    formula: ['MTBF = Run time ÷ Failures', 'MTBF falling = lower in each of the last three months'],
  },
  reliabilityRestore: {
    formula: ['Mean time to restore = Σ (Production restored − Failure start) ÷ Failures restored'],
  },
  reliabilityMttr: {
    formula: ['MTTR = Σ Active repair time ÷ Failures repaired'],
    rule: 'MTTR is repair time only; the full outage is the mean time to restore.',
  },
  chronic: {
    formula: ['Chronic: stops ≥ median, mean stop < median', 'Sporadic: stops < median, mean stop ≥ median', 'Major: both ≥ median', 'Minor: both < median'],
  },
  scorecard: {
    formula: [...OEE_FORMULA.slice(0, 1), 'Utilisation = Good output ÷ Capacity', 'Capacity lost = (Capacity − Good output) ÷ Capacity', 'Plan attainment = Actual ÷ Plan'],
  },
} satisfies Readonly<Record<string, ReportHelpEntry>>;
