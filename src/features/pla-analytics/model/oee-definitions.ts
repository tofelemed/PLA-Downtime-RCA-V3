import type { HelpTerm } from '@/features/ux-kit/card-help';
import type { OeePolicy } from './analytics-scope';

/**
 * What OEE and Reconciled PLA OEE are, in the words every help dialog uses (Trends, OEE page): never "Operational"
 * or "ISO 22400" (owner 24 Oct 2026, pla-sme standards §1); Availability with its denominator and the schedule
 * classes it counts, Performance with the micro-stop rule (downtime-sme invariants 1, 9 and 11).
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

export const OEE_TERMS: Readonly<Record<OeePolicy, readonly HelpTerm[]>> = {
  operational: [
    { term: 'OEE', text: 'Good output at the sustained rate, as time, divided by scheduled time.' },
    {
      term: 'Availability',
      text: 'Run time divided by scheduled time: the planned, unplanned and external stops inside the schedule count against it; only time outside the approved schedule is left out. Stops shorter than the micro-stop threshold of the unit’s OEE policy stay in run time and lower Performance instead.',
    },
    {
      term: 'Performance',
      text: 'Output at the sustained rate divided by run time. Stops shorter than the micro-stop threshold of the unit’s OEE policy and slowdowns stay in run time and lower this figure; they are never added to Availability.',
    },
    { term: 'Quality', text: 'Good output divided by total output: off-specification, scrapped or downgraded product.' },
  ],
  reconciled: [
    { term: 'OEE', text: 'Good output divided by capacity, from the capacity ledger. Not available for a period whose capacity ledger still holds unaccounted loss.' },
    { term: 'Availability', text: 'Capacity less the availability losses (stops), divided by capacity.' },
    { term: 'Performance', text: 'What remains after the performance losses (slowdowns, micro-stops), divided by what remains after the availability losses.' },
    { term: 'Quality', text: 'Good output divided by good output plus the quality losses.' },
  ],
};

/** Why a loss events list and these figures can differ at the window's edges (pla-sme D4, downtime-sme M5). */
export const EVENT_EDGES = 'Loss events are listed when they overlap the window, while the figures sum periods that start in it, so the edges can differ.';

/** The reconciled ratios and the loss events they open count different ledgers (page 5 ruling 5). */
export const PLAN_LEDGER_NOTE = 'The loss events carry plan-ledger lost quantities, while these ratios use the capacity ledger, so their amounts differ.';
