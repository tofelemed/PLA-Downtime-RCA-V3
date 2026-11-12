import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import { CHAIN_KINDS, KIND_DEFINITIONS, kindLabel, REFERENCE_KINDS } from './capacity-gap-model';

/**
 * The help of the Capacity gap card (page 8 ruling 8, owner D10): what it shows (`info`, "What it shows" in
 * `AnalyticsCard`), how the figures fit together, each figure, where they lead, as of and approval, the missing-data
 * rules and the data basis. The report carries no calculation snapshot, so the page states the data basis itself from
 * the response time. No figure is printed but the 00:00 reading and the 100 % threshold.
 */
export interface CapacityGapHelp {
  info: string;
  help: CardHelpContent;
}

const PROFILES_AND_RATES = 'Configuration › Profiles & rates';

const INFO =
  'The production rates approved for each unit and product and in force at the instant named above the table, kind by kind, with the step between each pair of kinds in the capability chain and two utilisation ratios. One row per approved profile: a unit, a product and an operating mode. Kinds are shown side by side and never added together.';

const FIT: HelpSection = {
  heading: 'How the figures fit together',
  lines: [
    'Nameplate → Demonstrated → Sustained → Planning: each step is the upper kind minus the next one, in the upper kind’s unit',
    'The percentage under a step = the step ÷ the upper kind (the column heading names it)',
    'Sustained ÷ Nameplate and Planning ÷ Sustained: the two utilisation ratios',
    'Budget and Forecast are imported references: shown, never in a step or a ratio',
    'Every step and ratio is worked out from the stored rates, only between rates in the same unit and timebase; nothing is converted',
  ],
};

const kindTerms = (): HelpTerm[] => [...CHAIN_KINDS, ...REFERENCE_KINDS].map((kind) => ({ term: kindLabel(kind), text: KIND_DEFINITIONS[kind] }));

const FIGURES: HelpSection = {
  heading: 'Figures',
  terms: [
    ...kindTerms(),
    {
      term: 'A step (Nameplate − Demonstrated …)',
      text: 'The upper kind minus the next one, from the stored rates. Negative when the lower kind is higher, for example a planning rate above the sustained rate. “Gap” on this page means this step between two rates, not the production gap (planned minus actual) of the accounting statement.',
    },
    { term: 'Sustained ÷ Nameplate', text: 'The share of the design rate approved as sustainable.' },
    { term: 'Planning ÷ Sustained', text: 'The share of the sustainable rate the plan asks for; above 100 % the plan asks for more than the approved capability.' },
    { term: 'Product', text: 'The profile’s product; a mode other than normal is named in brackets.' },
  ],
};

const LEAD: HelpSection = {
  heading: 'Where the figures lead',
  terms: [
    { term: 'Product', text: `Opens the profile with every rate version, its effective dates and its state (${PROFILES_AND_RATES}). Operators: no link, their role does not open Profiles & rates.` },
    { term: 'Steps and ratios', text: 'No rows of their own: they come from the two rates beside them.' },
    {
      term: 'From the Overview',
      text: 'The Overview’s “Sustained capacity” leads here with the same units. Its waterfall used the sustained rate in force in each period of its window; this page shows the rates in force at one instant, so a rate changed inside that window reads differently here.',
    },
  ],
};

const AS_OF: HelpSection = {
  heading: 'As of and approval',
  text: 'As of is the plant date the rates are read at, at 00:00 plant time of that date; empty means now. Only approved profile and rate versions in force at that instant count; drafts, retired and superseded versions never show (the profile page lists them all). The page reads master data, not a calculation: no window, ledger or revision applies, and nothing here is provisional.',
};

const MISSING: HelpSection = {
  heading: 'When figures are missing',
  terms: [
    { term: 'not set', text: 'No approved version of that kind is in force at that instant. Nothing is estimated for it.' },
    { term: 'Not set on any profile', text: 'Kinds that no listed profile has: their columns, and the steps and ratios that need them, are left out until a profile has one.' },
    { term: '—', text: 'A step or ratio of a kind that is not set; the kind’s own cell says so.' },
    { term: 'different timebases (not converted)', text: 'The two rates are per hour and per day, for example. A step needs the same timebase, and nothing is converted.' },
    { term: 'different units (not converted)', text: 'The two rates are in different units of measure.' },
    { term: 'zero base', text: 'The rate a ratio divides by is zero.' },
    { term: 'Only the first … profiles are shown', text: 'More approved profiles match than the list holds; choose units or products to see the rest.' },
    { term: 'No approved production profile …', text: `No approved profile is in force for these units and products at that instant. Profiles and rates are prepared and approved in ${PROFILES_AND_RATES}.` },
  ],
};

/** "Data basis" from the response time (`asOf`, plant clock); none before data arrives. */
function basisPart(asOfText: string | null): HelpSection[] {
  if (!asOfText) return [];
  return [{ heading: 'Data basis', text: `Approved production profiles and their approved rate versions, as stored · ordered by unit, product and operating mode · as of ${asOfText}` }];
}

export function capacityGapHelp({ asOfText }: { asOfText: string | null }): CapacityGapHelp {
  return {
    info: INFO,
    help: { eyebrow: 'Capacity gap', title: 'About the capacity gap', sections: [FIT, FIGURES, LEAD, AS_OF, MISSING, ...basisPart(asOfText)] },
  };
}
