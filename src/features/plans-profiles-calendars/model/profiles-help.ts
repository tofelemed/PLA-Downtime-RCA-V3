import type { ReactNode } from 'react';
import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Profiles & rates';

/** The Profiles card's help (page 53 ruling 6): the old ⓘ note's three sentences are in "Rates" and "Valuation rates". */
export function profilesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About profiles',
    sections: [
      { heading: 'What it shows', text: 'Every profile version (unit × product × operating mode), 20 per page. A row opens the profile.' },
      {
        heading: 'Versions',
        lines: [
          'Draft → Approved. Approving a later version can end the approved one at its start; retired versions stay as history.',
          '“In force” marks the approved version whose validity contains now.',
        ],
      },
      {
        heading: 'Rates',
        lines: [
          'Planning rates set plan targets and the planned rate; sustained rates set sustained capacity and performance; budget and forecast rates are for comparison; nameplate and demonstrated rates are references.',
          'Plans need approved rates: there is no default rate.',
        ],
      },
      {
        heading: 'Valuation rates',
        text: 'Finance’s rates per quantity, in USD or IRR as recorded. Losses are valued only after finance approves a valuation policy; a missing rate leaves a loss “Not valued”, never 0.',
      },
      {
        heading: 'Who can change them',
        text: 'Master-data administrators and manager approvers draft profiles and rates; another manager approver approves them. Finance maintainers draft valuation rates; a finance approver other than the author approves them. An imported rate file waits for another manager approver.',
      },
    ],
  };
}

/** The Transition standards card's help (page 53 ruling 7). */
export function transitionsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About transition standards',
    sections: [
      { heading: 'What it shows', text: 'The approved reference durations per grade change of the chosen unit; the most specific entry applies.' },
      { heading: 'How it is used', text: 'Transition loss within the reference is an allowance; beyond it, an overrun. A grade change without a standard is all loss and flagged; there is never a default.' },
      { heading: 'Time share', text: 'Without a reference off-grade quantity, the off-grade is the share of the reference time.' },
    ],
  };
}

/** The Streams card's help (page 53 ruling 8). */
export function streamsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About streams',
    sections: [
      { heading: 'What it shows', text: 'Parallel trains or lines of the chosen unit with their share of the unit’s rate.' },
      { heading: 'How it is used', text: 'With runs recorded, each product gets the capacity of the stream time it ran; without, the unit is one stream.' },
    ],
  };
}

/** The Rate file card's help (page 53 ruling 18; Ask 53.2). */
/** `columns`: the file's first line in the monospace identifier style (UI review 53.6), shown once under the words. */
export function rateFileHelp(columns: ReactNode): CardHelpContent {
  return {
    eyebrow: 'Import rates',
    title: 'About the rate file',
    sections: [
      {
        heading: 'The file',
        text: 'Budget, forecast or MPC rates from a CSV file. Its first line names the columns exactly as below; they hold the unit code, product code, operating mode, rate, timebase, and the effective from and to times with their UTC offset.',
        lines: [columns],
      },
      { heading: 'Whole or nothing', text: 'A file with any refused line is not imported; every refused line is listed.' },
      { heading: 'Revisions', text: 'A later file with the same document reference is a correction: on approval it retires the earlier revision’s rates. MPC rows become sustained rates.' },
      { heading: 'After Import', text: 'The file is checked, then waits for another manager approver, who approves it (the rates are stored as approved) or returns it with a reason.' },
    ],
  };
}
