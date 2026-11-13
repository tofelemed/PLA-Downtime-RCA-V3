import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** The crew card's former ⓘ, word for word (page 16 ruling 9). */
const CREW_INFO = 'Crew of the shift each period belongs to; periods without a crew rotation are “No crew”.';

/** What a "No crew" row says under its name (page 16 ruling 13). */
export const NO_CREW_HINT = 'Periods without a crew rotation: no filter for them';

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: 'Stop time (Duration) or stop count (Frequency) per crew for the units, products, shifts, crews, schedule class and revision in the band, largest first, from the page’s one calculation snapshot.',
};

const FIT: HelpSection = {
  heading: 'How the figures fit together',
  lines: [
    CREW_INFO,
    'Crews come from the calendar’s rotations; they never change scheduled time',
    'Durations are allocated as on Causes & Pareto, so the rows add up to the scope’s stop time; micro-stops (shorter than the micro-stop threshold of the unit’s OEE policy, set per unit and asset class; process trips never) are left out unless “Include micro-stops” is ticked',
    'Share is of all crew rows. Periods is the number of the crew’s periods with stop time in the figure: a crew that worked more periods can carry more stop time, so read the two together',
    'Every figure is calculated before it reaches this page; the page adds and divides nothing',
  ],
};

const FIGURES: HelpSection = {
  heading: 'Figures',
  terms: [
    { term: 'Downtime', text: 'Allocated stop time of the crew’s periods' },
    { term: 'Stops', text: 'Stop occurrences starting in the window (Frequency)' },
    { term: 'Share', text: 'Of all crew rows' },
    { term: 'Periods', text: 'The crew’s periods with stop time in the figure' },
  ],
};

const LEADS: HelpSection = {
  heading: 'Where the rows lead',
  terms: [
    {
      term: 'A crew',
      text: 'Causes & Pareto › Downtime reasons with this crew added to the band and every other filter kept: the crew’s stop time by reason, adding up to its row here; each reason then lists its stops. No stop list filters by crew yet.',
    },
    { term: 'No crew', text: `“${NO_CREW_HINT}”.` },
  ],
};

const WHEN_MISSING: HelpSection = {
  heading: 'When figures are missing',
  terms: [
    { term: 'Totals are incomplete', text: 'The share of periods calculated and how many are missing; units and days without a plan or calendar are on calendar basis in the Downtime summary.' },
    { term: 'No calculated period in this window', text: 'Nothing is calculated, so no crew is listed.' },
    { term: 'No downtime in this window', text: 'Periods are calculated and hold no stop time.' },
  ],
};

/**
 * The crew card's one help (page 16 rulings 9, 13, 19, 21): what the rows hold, the old ⓘ word for word, why Periods sits
 * beside the figure, where a crew leads, the micro-stop source without a value, the missing-data rules and the data basis.
 */
export function crewHelp({ basis }: { basis: string | null }): CardHelpContent {
  const sections: HelpSection[] = [
    WHAT_IT_SHOWS,
    FIT,
    FIGURES,
    LEADS,
    WHEN_MISSING,
    ...(basis ? [{ heading: 'Data basis', text: `${basis}. The time trend and Export period summary use the same snapshot.` }] : []),
  ];
  return { eyebrow: 'Downtime analysis', title: 'About Crew comparison', sections };
}
