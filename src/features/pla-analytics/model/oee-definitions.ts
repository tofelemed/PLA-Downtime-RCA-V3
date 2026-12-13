import type { OeePolicy } from './analytics-scope';

/**
 * What OEE and Reconciled PLA OEE are, in the words every "?" uses (Trends, OEE page): never "Operational" or
 * "ISO 22400" (owner 24 Oct 2026, pla-sme standards §1). The formulas and the one rule each needs (owner 13 Dec 2026:
 * "?" holds the formula and the essential rule only).
 */
export const OEE_FORMULAS: Readonly<Record<OeePolicy, readonly string[]>> = {
  operational: [
    'OEE = Availability × Performance × Quality',
    'Availability = run time ÷ scheduled time',
    'Performance = output at the sustained rate ÷ run time',
    'Quality = good ÷ total output',
  ],
  reconciled: [
    'Reconciled PLA OEE = Availability × Performance × Quality = good ÷ capacity',
    'Capacity = good + availability, performance and quality losses of the capacity ledger',
    'Availability = (good + performance loss + quality loss) ÷ capacity',
    'Performance = (good + quality loss) ÷ (good + performance loss + quality loss)',
    'Quality = good ÷ (good + quality loss)',
  ],
};

/** Figures over several periods are summed terms, never averaged percentages (pla-sme §3.6). */
export const SUMMED_RULE = 'Added up over the periods first, then divided: never an average of percentages';

/** The essential rule of each policy, after the formulas. */
export const OEE_RULES: Readonly<Record<OeePolicy, readonly string[]>> = {
  operational: [SUMMED_RULE],
  reconciled: [SUMMED_RULE, 'Not available while a period’s capacity ledger holds unaccounted loss'],
};
