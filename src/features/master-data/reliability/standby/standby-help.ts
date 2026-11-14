import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

const EYEBROW = 'Standby equipment';

/** Today's ⓘ of the Registrations card, word for word (page 47 ruling 20). */
const REGISTRATIONS_INFO = 'Equipment that waits on standby is judged on failed starts per demand, not on calendar time.';
/** Today's ⓘ of the Measures card, with the exposure now in its own column (ruling 22). */
const MEASURES_INFO =
  "Failed starts per start demand and test failures are counted separately; the operating MTBF uses the asset's own running time. With no failure the running time is shown, never infinity.";

/** The one help of the Registrations card (ruling 20). */
export function registrationsHelp(): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: `Every standby registration of the units you may see, whatever the window. ${REGISTRATIONS_INFO}` },
    {
      heading: 'Columns',
      terms: [
        { term: 'Evaluated', text: 'Which measure counts for the asset: on demand (failed starts per demand), on running (operating MTBF), or both.' },
        { term: 'Standby from · Until', text: 'The duty’s start on the plant clock, and its end or “In duty”.' },
      ],
    },
    { heading: 'Retiring', text: 'Retire ends the duty now. Its demands and failures stay in the log and in the measures.' },
    { heading: 'Who registers', text: 'Operators, reliability engineers, integration administrators and manager approvers.' },
  ];
  return { eyebrow: EYEBROW, title: 'About standby registrations', sections };
}

/** The one help of the Measures card (ruling 22): what it shows, how the figures fit, each column, the basis, absence. */
export function measuresHelp(): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: MEASURES_INFO },
    {
      heading: 'How the figures fit together',
      lines: [
        'Failure on demand = failed starts ÷ start demands',
        'Test failures = failed proof tests ÷ proof tests',
        'Operating MTBF = running time ÷ failures while running',
      ],
    },
    {
      heading: 'Columns',
      terms: [
        { term: 'Failure on demand', text: 'Failed starts of the window’s start demands, with both counts.' },
        { term: 'Test failures', text: 'Failed proof tests of the window’s proof tests, with both counts.' },
        { term: 'Operating MTBF', text: 'Running time per failure while running.' },
        { term: 'Running time', text: 'The asset’s own running periods in the window, merged; an open run counts to now. It is the MTBF’s exposure.' },
        { term: 'Time on standby', text: 'Time on standby duty inside the window.' },
        { term: 'Log ↓', text: 'Shows that asset’s log entries below.' },
      ],
    },
    { heading: 'Data basis', text: 'The log entries of the window in the band, and the registrations in force during it.' },
    {
      heading: 'When values are missing',
      text: '“No start demands”, “No tests”, “No running time”, “No failures in the window”: the figure cannot be worked out, and the reason is said instead of 0 % or infinity.',
    },
  ];
  return { eyebrow: EYEBROW, title: 'About standby measures', sections };
}

/** The one help of the Log entries card (ruling 23). */
export function logHelp(): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: 'Start demands, proof tests and running periods of standby equipment that overlap the window, latest first, 20 per page.' },
    {
      heading: 'Columns',
      terms: [
        { term: 'Entry', text: 'Start demand, Proof test or Running period.' },
        { term: 'End', text: '“Still running” while a running period has no end.' },
        { term: 'Outcome', text: 'Success, Failed to start or Failed while running.' },
        { term: 'Log reference', text: 'The external reference; an import replaces the entry with the same reference. “Not recorded” when there is none.' },
        { term: 'Stop', text: 'The stop the entry belongs to, when one is linked; “Not linked” otherwise.' },
      ],
    },
    { heading: 'Filters', text: 'The window in the band; “Log ↓” on a measures row shows one asset’s entries, and “Show every asset” lists them all again.' },
    { heading: 'Importing', text: '“Import log CSV” opens the import page. Every row is stored, or none.' },
  ];
  return { eyebrow: EYEBROW, title: 'About the standby log', sections };
}

/** More of the import page's "Expected columns" help (ruling 25): the rows the file holds and how an import stores them. */
export function importColumnsHelp(): CardHelpContent {
  const sections: HelpSection[] = [
    {
      heading: 'Rows',
      text: 'One row per start demand (kind demand), proof test (test) or running period (run) of a standby asset, with its start and end and its outcome.',
    },
    { heading: 'Replacing', text: 'A row whose external reference is already stored replaces that entry; the others are added.' },
    { heading: 'Check and Import', text: 'Check reads the rows here and lists what to fix; nothing is sent. Import stores every row, or none when one is refused.' },
  ];
  return { eyebrow: 'Import standby log', title: 'About expected columns', sections };
}
