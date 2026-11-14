import type { CardHelpContent } from '@/features/ux-kit/card-help';

const PROFILE = 'Profile';

/** The version card's help (page 53 ruling 12): what a profile is, the frozen rule, the capacity models, approval. */
export function profileVersionHelp(): CardHelpContent {
  return {
    eyebrow: PROFILE,
    title: 'About profile versions',
    sections: [
      { heading: 'What it is', text: 'What a unit can make of a product in one operating mode: the quantity unit and timebase of its rates, the capacity model and the validity.' },
      { heading: 'Versions', text: 'A draft can change; an approved version never changes. A change is a new profile version with the same unit, product and operating mode. Retired versions stay as history.' },
      { heading: 'Capacity models', text: 'Single stream: one product at a time. Shared capacity and independent streams matter only when products run at the same time.' },
      { heading: 'Approving', text: 'New plans and calculations from its start use the approved version; approving can end the approved version it overlaps at its start.' },
      { heading: 'Who approves', text: 'Master-data administrators and manager approvers draft; another manager approver approves, never the author.' },
    ],
  };
}

/** The Rates card's help (page 53 ruling 13). */
export function ratesHelp(): CardHelpContent {
  return {
    eyebrow: PROFILE,
    title: 'About rates',
    sections: [
      {
        heading: 'Kinds',
        text: 'Planning rates set plan targets and the planned rate; sustained rates set sustained capacity and performance; budget and forecast rates are for comparison; nameplate and demonstrated rates are references.',
      },
      { heading: 'Per second', text: 'The rate converted for the calculations, to 8 decimals.' },
      { heading: 'Approving', text: 'Another manager approver approves a draft. An approval that overlaps an approved version of the same kind is refused, naming the conflicting versions, unless it ends that version at its start.' },
      { heading: 'Imported', text: 'Rates stored from an imported rate file carry “Imported”.' },
    ],
  };
}

/** The Valuation rates card's help (page 53 ruling 14, Ask 53.4 (a)). */
export function valuationRatesHelp(): CardHelpContent {
  return {
    eyebrow: PROFILE,
    title: 'About valuation rates',
    sections: [
      { heading: 'Bases', text: 'Each basis values a loss of this profile per quantity; the rework yield is a ratio, without a currency.' },
      { heading: 'Currency', text: 'Each value shows the currency it was recorded in. The USD / IRR switch applies to valued losses, not to these rates.' },
      {
        heading: 'Approving',
        text: 'Finance maintainers draft; a finance approver other than the author approves. Approving queues a revaluation of the periods it covers; approved periods get a change proposal, never an overwrite.',
      },
      { heading: 'Missing rates', text: 'Without an approved rate, the losses of this profile stay “Not valued”, never 0.' },
    ],
  };
}

/** The Stream runs card's help (page 53 ruling 8; the old ⓘ text). */
export function runsHelp(): CardHelpContent {
  return {
    eyebrow: 'Profiles & rates',
    title: 'About stream runs',
    sections: [
      { heading: 'What it shows', text: 'Which product each stream ran from its start, and the lot it made.' },
      { heading: 'How it is used', text: 'Output measured with a lot code keeps the grade of its run; a stream’s capacity goes to the product it ran.' },
      { heading: 'Who records them', text: 'Period writers record a run and end it.' },
    ],
  };
}

/** The profile form's Details help (page 53 ruling 16; the old ⓘ text). */
export function profileFormHelp(): CardHelpContent {
  return {
    eyebrow: PROFILE,
    title: 'About profile details',
    sections: [
      { heading: 'Saving', text: 'Saved as a draft; another manager approver approves it. An approved version never changes.' },
      { heading: 'Quantity unit', text: 'The unit (e.g. t) of every rate of this profile.' },
      { heading: 'Capacity model', text: 'Shared capacity and independent streams matter only when products run at the same time.' },
    ],
  };
}
