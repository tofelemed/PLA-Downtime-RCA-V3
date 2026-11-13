import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

const EYEBROW = 'Asset reliability';

/** Today's definition of the operations card, word for word (page 26 ruling 7). */
export const OPERATIONS_INFO =
  'Maintenance operations from the CMMS, linked to the stops they repaired. Diagnosis, repair and functional test count as active repair; other operations do not.';

const COLUMNS: HelpSection = {
  heading: 'Columns',
  terms: [
    { term: 'Work order', text: 'The work-order and operation numbers as the CMMS writes them, with the operation’s own text under them.' },
    { term: 'Kind', text: 'Diagnosis, Repair or Functional test count as active repair. “Other (not counted)” is the only kind left out of it.' },
    { term: 'Asset', text: 'The asset the operation worked on, as “CODE — Name”.' },
    { term: 'Actual start · Actual end', text: 'When the operation really started and ended, on the plant clock; never the work order’s creation or closure.' },
    { term: 'Waiting', text: 'Time inside the operation spent waiting (parts, permit, crew) and why; it is taken out of active repair.' },
    { term: 'Stop', text: 'The stop the operation repaired; “Open” leads to the stop’s Repair tab.' },
    { term: 'Source', text: 'The system the row came from.' },
  ],
};

const WHERE_THEY_COUNT: HelpSection = {
  heading: 'Where the operations count',
  lines: [
    'Mean active repair time (MTTR), on Reliability (MTBF/MTTR) and on each stop’s Repair tab: the stop’s diagnosis, repair and test operations, overlapping time counted once, minus waiting.',
    'Mean time to restore production comes from the stop itself, not from these operations; the two are shown side by side, never one for the other.',
    'A stop with no diagnosis, repair or test operation gives no active repair time.',
  ],
};

const FILTERS: HelpSection = {
  heading: 'Filters',
  text: 'The asset in the band, or one stop when the page is opened from that stop’s Repair tab (“Show every stop” leaves it).',
};

const MISSING: HelpSection = {
  heading: 'When values are missing',
  terms: [
    { term: 'Still running', text: 'The operation has no end yet; its stop’s active repair time is known once it ends.' },
    { term: '—', text: 'No waiting recorded, or no asset named.' },
    { term: 'Not linked', text: 'No stop was named, and no stop of the asset was running at the operation’s start.' },
    { term: 'Asset not in the active list', text: 'The asset has been retired.' },
  ],
};

/**
 * The one help of the Operations card (page 26 ruling 7): today's definition first, then the order of the rows (oldest
 * first, Ask 2), each column, where the operations count, the filters and the words for missing values.
 */
export function operationsHelp(): CardHelpContent {
  const shows: HelpSection = { heading: 'What it shows', text: `${OPERATIONS_INFO} One row per operation of the units you may see, oldest first, 20 per page.` };
  return { eyebrow: EYEBROW, title: 'About work-order operations', sections: [shows, COLUMNS, WHERE_THEY_COUNT, FILTERS, MISSING] };
}

/** The one help of the import card (page 26 ruling 7): the matching rule in words, Check and Import, the times, what follows. */
export function importHelp(): CardHelpContent {
  const sections: HelpSection[] = [
    {
      heading: 'What it does',
      text: 'A row replaces the stored operation with the same work-order and operation numbers, or adds it; a row without a stop is linked to the stop of its asset running at the operation start.',
    },
    {
      heading: 'Check and Import',
      terms: [
        { term: 'Check', text: 'Reads the pasted rows here and lists what to fix; nothing is sent.' },
        { term: 'Import', text: 'Sends every row; all rows are stored, or none when one is refused (the refused rows stay in the box with what to fix).' },
      ],
    },
    { heading: 'Times', text: 'Start, end and waiting are the operation’s actual times, never the work order’s creation or closure.' },
    { heading: 'After the import', text: 'The periods of the linked stops are recalculated, so their Mean active repair time follows.' },
  ];
  return { eyebrow: EYEBROW, title: 'About the CMMS import', sections };
}
