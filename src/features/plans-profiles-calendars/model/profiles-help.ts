import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The Profiles card's "?" (owner 14 Dec 2026: the hard rules only). */
export function profilesHelp(): CardHelpContent {
  return {
    title: 'Profiles',
    sections: [
      { heading: 'Versions', text: 'An approved version never changes: a change is a new version of the same unit, product and operating mode.' },
      { heading: 'No default rate', text: 'Plans and capacity need an approved planning and sustained rate; there is never a default rate.' },
    ],
  };
}

/** The Transition standards card's "?" (LA-08, SME E1): how a grade change is booked against its reference. */
export function transitionsHelp(): CardHelpContent {
  return {
    title: 'Transition standards',
    sections: [
      {
        heading: 'Rule',
        lines: ['transition loss ≤ reference → allowance', 'transition loss − reference → overrun', 'no approved standard → all loss, flagged'],
      },
      { heading: 'Which entry applies', text: 'The most specific one; a blank catalyst or mode means any. Without a reference off-grade the off-grade is the share of the reference time.' },
    ],
  };
}

/** The Streams card's "?" (SME E6 / LA-10): the capacity a product gets from a stream. */
export function streamsHelp(): CardHelpContent {
  return {
    title: 'Streams',
    sections: [
      { heading: 'Capacity of a product', lines: ['stream share × unit rate × stream time the product ran'] },
      { heading: 'Without runs', text: 'The unit is one stream and every product uses the whole period.' },
    ],
  };
}

/** The rate file's columns in words: the format rule behind the "?" of the expected columns (page 53 ruling 18; Ask 53.2). */
export const RATE_FILE_COLUMN_HELP =
  'unit code, product code, operating mode, rate, timebase, and the effective from and to times with their UTC offset. A file with any refused line is not imported. A later file with the same document reference is a correction: on approval it retires the earlier revision’s rates. MPC rows become sustained rates.';
