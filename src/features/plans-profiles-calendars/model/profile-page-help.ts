import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The version card's "?" (owner 14 Dec 2026: the hard rules only). */
export function profileVersionHelp(): CardHelpContent {
  return {
    title: 'Profile version',
    sections: [
      { heading: 'Versions', text: 'A draft can change; an approved version never changes. Approving can end the approved version it overlaps at its start.' },
      { heading: 'Capacity models', text: 'Single stream: one product at a time. Shared capacity and independent streams matter only when products run at the same time.' },
    ],
  };
}

/** The Rates card's "?" (pla-sme: the formulas behind the planned rate and sustained capacity). */
export function ratesHelp(): CardHelpContent {
  return {
    title: 'Rates',
    sections: [
      { heading: 'Per second', lines: ['per second = rate ÷ timebase in seconds (8 decimals)'] },
      { heading: 'Use', lines: ['planned rate = plan target ÷ eligible planned time', 'sustained capacity = sustained rate × scheduled time'] },
      { heading: 'Rule', text: 'No default rate. An approval that overlaps an approved version of the same kind is refused unless it ends that version at its start.' },
    ],
  };
}

/** The Valuation rates card's "?" (owner decision 9; SME: missing is stated, never zero). */
export function valuationRatesHelp(): CardHelpContent {
  return {
    title: 'Valuation rates',
    sections: [
      { heading: 'Rule', text: 'US dollars only; the rework yield is a ratio without a currency. Without an approved rate the losses of this profile read “Not valued”, never 0.' },
    ],
  };
}

/** The Stream runs card's "?": what a run decides. */
export function runsHelp(): CardHelpContent {
  return {
    title: 'Stream runs',
    sections: [{ heading: 'Rule', text: 'Output measured with a lot code keeps the grade of its run; a stream’s capacity goes to the product it ran.' }],
  };
}
