import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** The eyebrow of every card help on Reports (page 40 ruling 8; Overview C-1: the page's own name). */
export const REPORTS_EYEBROW = 'Reports';

/** One card's help on Reports: what it shows (the card's former ⓘ text, word for word), then its own parts. */
export interface ReportHelpEntry {
  shows: string;
  sections?: readonly HelpSection[];
}

/** A card of the report look (`ReportCard`): what it shows first, then its columns, rules and where rows lead. */
export function cardHelpOf(entry: ReportHelpEntry): CardHelpContent {
  return { eyebrow: REPORTS_EYEBROW, sections: [{ heading: 'What it shows', text: entry.shows }, ...(entry.sections ?? [])] };
}

/**
 * An analysis card (`AnalyticsCard`): it passes `shows` as its own text, which becomes "What it shows", and adds the data
 * basis last; this is the rest, under the Reports eyebrow.
 */
export function ruleHelpOf(entry: ReportHelpEntry): CardHelpContent {
  return { eyebrow: REPORTS_EYEBROW, sections: [...(entry.sections ?? [])] };
}

/** "On a plant that declares its losses …": said once in each capacity card's help (owner D22, page 40 Ask 1). */
export const DECLARED_HELP: HelpSection = {
  heading: 'Plants that declare their losses',
  text: 'A plant that declares its losses computes no capacity figures: the card or column says "Not available" instead.',
};

const OEE_TERMS: HelpSection = {
  heading: 'Figures',
  terms: [
    { term: 'OEE', text: 'Availability × performance × quality of the same periods, by the operational OEE policy.' },
    { term: 'Availability', text: 'The share of the planned production time the unit ran.' },
    { term: 'Performance', text: 'The output while running against the output at the reference rate.' },
    { term: 'Quality', text: 'Good output ÷ total output.' },
  ],
};

/** The Reports cards of the PLA side (OEE and downtime, Loss value, Exports). */
export const PLA_REPORT_HELP = {
  oeeByDay: {
    shows: 'Operational OEE with its availability, performance and quality per plant date the periods start on.',
    sections: [
      OEE_TERMS,
      { heading: 'No approved plan or declared target', text: 'A date whose periods no approved plan or declared target covers shows no figures and says so; the card’s note links to Plans once.' },
      DECLARED_HELP,
      { heading: 'Where rows lead', text: 'Dates open nothing: PLA › OEE holds the same figures by unit and by product.' },
    ],
  },
  downtimeByReason: {
    shows: 'Stopped time per reason over the chosen periods, largest first, with its share and the number of periods it appears in. "Not coded" collects the stops without a reason.',
    sections: [
      {
        heading: 'Columns',
        terms: [
          { term: 'Downtime', text: 'The stopped time the periods carry for the reason.' },
          { term: 'Share', text: 'Of all the downtime shown.' },
          { term: 'Periods', text: 'How many periods the reason appears in.' },
        ],
      },
      { heading: 'Where rows lead', text: 'Each reason opens its stops in the Event Hub, with these dates, units and revision; "Not coded" opens the stops still to code.' },
    ],
  },
  exports: {
    shows: 'The period summary and the loss lines of the chosen units and dates, as CSV or PDF.',
    sections: [{ heading: 'Approved content', text: 'Only approved periods are exported; while the choice includes drafts the buttons are off and the reason shows beside them.' }],
  },
  lossValue: {
    shows: 'The money value of the losses per unit in the display currency, largest first, with the total.',
    sections: [
      { heading: 'Valuation', text: 'Values come from each period’s calculation in the approved valuation policy. A loss without a value reads "Not valued" with its reason, never 0; nothing is converted between currencies.' },
    ],
  },
  economicBreakdown: {
    shows: 'The economic impact of the losses by component: lost contribution, scrap cost, salvage, disposal, downgrade difference, rework cost, yield loss and displaced output, with the total.',
    sections: [{ heading: 'Not broken down', text: 'Values from before the breakdown are listed as not broken down.' }],
  },
} satisfies Readonly<Record<string, ReportHelpEntry>>;
