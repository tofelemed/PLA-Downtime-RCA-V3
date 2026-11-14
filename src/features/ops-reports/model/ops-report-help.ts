import type { HelpSection } from '@/features/ux-kit/card-help';
import { DECLARED_HELP, type ReportHelpEntry } from '@/features/pla-analytics/reports/report-help';

/**
 * The help of each operating report's cards (R1–R12, page 40 ruling 8): what the card shows, its columns, the report's
 * rule of DECISIONS 2026-10-20 in plain words and where its rows lead (ruling 15).
 */

const OEE_FIGURES: HelpSection = {
  heading: 'Figures',
  terms: [
    { term: 'OEE', text: 'Availability × performance × quality of the same periods.' },
    { term: 'Availability', text: 'The share of the planned production time the unit ran.' },
    { term: 'Performance', text: 'The output while running against the output at the reference rate.' },
    { term: 'Quality', text: 'Good output ÷ total output.' },
  ],
};

const PRODUCTION_COLUMNS: HelpSection = {
  heading: 'Columns',
  terms: [
    { term: 'Plan · Actual', text: 'The plan’s target and the good output of the shown periods; "No plan" when no plan target covers the product.' },
    { term: 'Plan attainment', text: 'Actual ÷ plan.' },
    { term: 'Prime · Wide spec', text: 'Prime output; wide spec is conforming output, shown on its own.' },
    { term: 'Off-grade', text: 'Downgrade + transition off-grade + scrap + rework + rejects not yet classified.' },
    { term: 'Prime yield', text: 'Prime ÷ gross output.' },
    { term: 'Capacity', text: 'Approved sustained rate × scheduled time; not computed on a plant that declares its losses.' },
  ],
};

const ACTUALS_INCOMPLETE: HelpSection = {
  heading: 'Actuals incomplete',
  text: 'A product marked "Actuals incomplete" still has periods without complete actuals; its output may still change.',
};

const SHIFT_WINDOW: HelpSection = {
  heading: 'Shift window',
  text: 'The shift runs from the earliest start to the latest end of the chosen units’ shift instances on the plant date.',
};

const TRANSITION_RULE: HelpSection = {
  heading: 'Standard and excess',
  text: 'Each transition is measured against the standard the calculation applied, never one matched again for this report. Excess is the duration minus the standard’s reference time.',
};

const RELIABILITY_RULE: HelpSection = {
  heading: 'Months',
  text: 'Each plant month sums the reliability terms of its periods, with the same definitions as Reliability (MTBF/MTTR). The assets shown are the 30 with the most failures on these dates.',
};

const RELIABILITY_ROWS: HelpSection = {
  heading: 'Where rows lead',
  text: 'Rows open nothing: Reliability (MTBF/MTTR) holds the failures, the exposure and the repairs behind each figure.',
};

export const OPS_REPORT_HELP = {
  dailyOee: {
    shows: 'The operational OEE of the chosen days with its availability, performance and quality, over the same periods (the reconciled OEE is not part of this report).',
    sections: [OEE_FIGURES, DECLARED_HELP],
  },
  production: {
    shows: 'Output per product: plan, actual and plan attainment, prime, wide spec, off-grade and prime yield beside the capacity, from the shown runs. A product marked "Actuals incomplete" may still change; "No plan" when no plan target covers it.',
    sections: [
      PRODUCTION_COLUMNS,
      ACTUALS_INCOMPLETE,
      { heading: 'Month to date', text: 'The month-to-date section runs over the financial month of the month-close calendar, in whole production days.' },
      { heading: 'Where rows lead', text: 'Rows open nothing: the Accounting statement holds each day’s planned and actual output.' },
    ],
  },
  eventStatus: {
    shows: 'How many loss events start on these dates, how many are ongoing, not coded and verified, and their durations: how far the figures can be trusted.',
    sections: [
      {
        heading: 'Columns',
        terms: [
          { term: 'Ongoing', text: 'Events that have not ended yet.' },
          { term: 'Not coded', text: 'Events without a reason.' },
          { term: 'Verified', text: 'Events whose coding a verifier confirmed.' },
          { term: 'Not coded duration', text: 'The time of the events without a reason.' },
        ],
      },
      { heading: 'Where rows lead', text: 'Rows open nothing: the Event Hub lists the events, with "To code" for those without a reason.' },
    ],
  },
  lossBreakdown: {
    shows: 'The losses against the plan on these dates, grouped as the title says, largest first: in quantity and, for roles that see money, in value.',
    sections: [
      { heading: 'Loss lines', text: 'From the plan-ledger loss lines of the shown periods. Lines without a value never count as 0; a quality line without a class reads "Not classified".' },
    ],
  },
  handoverProduction: {
    shows: 'The output per product of the shift’s periods: plan, actual, prime, wide spec, off-grade and prime yield beside the capacity.',
    sections: [SHIFT_WINDOW, PRODUCTION_COLUMNS, ACTUALS_INCOMPLETE],
  },
  handoverEvents: {
    shows: 'The loss events that overlap the shift, oldest first, ongoing ones included, with how far each is coded.',
    sections: [
      SHIFT_WINDOW,
      { heading: 'Events listed', text: 'Events overlapping the shift are listed, at most 100; the Event Hub lists all of them. An event that has not ended reads "Ongoing".' },
      { heading: 'Coding', text: '"Not coded": no reason yet. "Coded" and "Verified" as recorded on the event.' },
      { heading: 'Where rows lead', text: 'Each event opens its event page, where it is coded or closed.' },
    ],
  },
  handoverNotes: {
    shows: 'The notes written for the next shift of these units on this plant date.',
    sections: [
      { heading: 'Notes', text: 'Notes are kept as written: a correction is a new note, and notes are never edited or deleted. Each holds up to 2,000 characters.' },
      { heading: 'Who writes', text: 'Any role that records events adds a note; anyone who can read the unit reads them.' },
    ],
  },
  certification: {
    shows: 'Where the month’s close stands: periods approved, production days certified, what still stands before the lock, and who signed each step.',
    sections: [
      { heading: 'Statement month', text: 'The statement covers one financial month of the month-close calendar: its production days at the plant’s day start, approved figures by default.' },
      { heading: 'Counts', text: 'A period counts when an approved plan, or a declared unit’s declared target, covers it; days that neither covers are counted apart.' },
    ],
  },
  restatements: {
    shows: 'Approved revisions that replaced an approved one, for periods of this month, newest first: the good output before and after, and how finance posts the change.',
    sections: [
      { heading: 'Listed', text: 'At most 200, newest first. After close: the revision was approved after the month was closed.' },
      { heading: 'Where rows lead', text: 'Rows open nothing yet: each period is on its plan’s period page.' },
    ],
  },
  transitionPairs: {
    shows: 'Each product change on these dates: how many transitions, their mean, best and worst duration, how many ran over the standard and the mean excess, worst mean excess first.',
    sections: [TRANSITION_RULE, { heading: 'Means', text: 'Means count ended transitions only.' }],
  },
  transitionList: {
    shows: 'Each grade transition on these dates, newest first, against its standard, with the loss within and over the standard and the off-grade.',
    sections: [
      TRANSITION_RULE,
      { heading: 'Words', text: '"Not calculated": no shown run holds the transition’s loss lines. "No standard": none applied. "Ongoing": the transition has not ended. At most 500 are listed.' },
      { heading: 'Where rows lead', text: 'Each transition opens its event page.' },
    ],
  },
  dispositions: {
    shows: 'What quality decided for the lots produced on these dates, by class, decision and product, and how many lots still wait for a decision.',
    sections: [{ heading: 'Counted', text: 'Dispositions count by the time the lot was produced; superseded ones are left out.' }],
  },
  primeYield: {
    shows: 'Prime yield per plant date and product, newest first: gross, prime and off-grade output, and prime ÷ gross.',
    sections: [{ heading: 'Where rows lead', text: 'Rows open nothing: the Accounting statement holds each day’s output.' }],
  },
  rateLoss: {
    shows: 'Equivalent downtime: the rate lost by slowdowns as time at the reference rate.',
    sections: [
      { heading: 'Running below rate', text: 'Equivalent downtime is never added to stopped time. Performance is the OEE part of the same periods.' },
      DECLARED_HELP,
    ],
  },
  planAdherence: {
    shows: "Volume adherence counts each day's output only up to that day's plan.",
    sections: [
      {
        heading: 'Columns',
        terms: [
          { term: 'Planned days · Ran as planned', text: 'Plant days the plan gave the grade, and those on which it ran.' },
          { term: 'Planned, not run · Run without plan', text: 'Planned days it did not run, and days it ran without a plan.' },
          { term: 'Attainment', text: 'Actual ÷ plan over the dates.' },
          { term: 'Volume adherence', text: "Σ min(actual, plan) per day ÷ Σ plan: it counts each day's output only up to that day's plan, so one day's overproduction never makes up for another day's shortfall." },
          { term: 'Day adherence', text: 'The share of planned days on which the grade ran.' },
        ],
      },
      { heading: 'Basis', text: 'Per product over the plant days of these dates, from the plan ledger’s target and actual.' },
    ],
  },
  compliance: {
    shows: 'Coding delay: from the end of a stop to its first coding with a reason.',
    sections: [
      { heading: 'Coding delay', text: 'Shown as the median and the 90th percentile, in whole seconds and never negative.' },
      { heading: 'Crews and shifts', text: 'A stop belongs to the crew and shift of the shift instance holding its start. Downtime coded is the coded share of downtime; Known state is the share of time with a known equipment state.' },
    ],
  },
  reliabilityMtbf: {
    shows: 'Mean time between failures per unit and asset by plant month.',
    sections: [RELIABILITY_RULE, { heading: 'MTBF falling', text: 'MTBF fell in each of the last three months that have a value; a plain rule, with no percentage threshold.' }, RELIABILITY_ROWS],
  },
  reliabilityRestore: {
    shows: 'Mean time to restore production per unit and asset by plant month: from a failure stop to production restored.',
    sections: [RELIABILITY_RULE, RELIABILITY_ROWS],
  },
  reliabilityMttr: {
    shows: 'Mean active repair time (MTTR) per unit and asset by plant month, from the recorded repair evidence.',
    sections: [RELIABILITY_RULE, RELIABILITY_ROWS],
  },
  chronic: {
    shows: 'Unplanned stops per reason or asset by how often they happen and how long they last, each placed against the medians of these dates.',
    sections: [
      { heading: 'Stops counted', text: 'Unplanned stops and stops of unknown schedule class, micro-stops included; planned and external stops are left out.' },
      { heading: 'Medians', text: 'Causes are cut at the medians of these dates’ causes that have stops; a tie counts as high. There are no fixed thresholds.' },
      { heading: 'Where rows lead', text: 'A reason or an asset opens its stops in the Event Hub; "Not coded" opens the stops still to code.' },
    ],
  },
  rcaOpen: {
    shows: 'The open investigations and actions as of now, whatever the dates: by age, status and due date.',
    sections: [
      { heading: 'Open and overdue', text: 'An open investigation has any status but Closed. An overdue action is open or in progress past its due date. Ages: up to 30, 31–60, 61–90 and over 90 days.' },
      { heading: 'Where counts lead', text: 'Open investigations, those past their target date and the overdue actions open their RCA lists. Ages and statuses have no list filter.' },
    ],
  },
  rcaClosed: {
    shows: 'The actions done and the investigations closed on these dates, how many actions were done on time and the mean days to close.',
    sections: [
      { heading: 'On time', text: 'An action is on time when it was done before the end of its due date’s day. The on-time share counts only actions that have a due date.' },
      { heading: 'Savings', text: 'Claimed and realised savings are in the cause portfolio.' },
    ],
  },
  scorecard: {
    shows: 'Twelve plant months ending with the month of the chosen dates: OEE and its parts, utilisation, capacity lost, plan attainment and the money lost.',
    sections: [
      {
        heading: 'Columns',
        terms: [
          { term: 'Utilisation', text: 'Good output ÷ capacity, on the capacity ledger.' },
          { term: 'Capacity lost', text: '(Capacity − good output) ÷ capacity.' },
          { term: 'Plan attainment', text: 'Actual ÷ plan, on the plan ledger.' },
          { term: 'Loss value', text: 'The plan-ledger loss value in the approved policy’s default view: "Not fully valued" rather than 0, "Not valued" for a month with no value.' },
        ],
      },
      DECLARED_HELP,
      { heading: 'Where rows lead', text: 'Months open nothing: the Accounting statement holds each period.' },
    ],
  },
} satisfies Readonly<Record<string, ReportHelpEntry>>;
