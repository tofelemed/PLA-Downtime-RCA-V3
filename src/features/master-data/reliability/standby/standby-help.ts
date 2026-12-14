import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The "?" of the Measures card (owner 14 Dec 2026: formulas only, and the one rule on missing values). */
export function measuresHelp(): CardHelpContent {
  return {
    title: 'Standby measures',
    sections: [
      {
        heading: 'Formulas',
        lines: [
          'Failure on demand = failed starts ÷ start demands',
          'Test failures = failed proof tests ÷ proof tests',
          'Operating MTBF = running time ÷ failures while running',
        ],
      },
      { heading: 'Missing values', text: 'Without demands, tests, running time or failures the reason is shown, never 0 % or infinity.' },
    ],
  };
}

/** The "?" of the Log entries card: the import's hard rules. */
export function logHelp(): CardHelpContent {
  return {
    title: 'Standby log',
    sections: [{ heading: 'Importing', text: 'A row whose external reference is already stored replaces that entry. Every row is stored, or none.' }],
  };
}

/** More of the import page's "Expected columns" help (ruling 25): the rows the file holds and how an import stores them. */
export function importColumnsHelp(): CardHelpContent {
  return {
    eyebrow: 'Import standby log',
    title: 'About expected columns',
    sections: [
      {
        heading: 'Rows',
        text: 'One row per start demand (kind demand), proof test (test) or running period (run) of a standby asset, with its start and end and its outcome.',
      },
      { heading: 'Replacing', text: 'A row whose external reference is already stored replaces that entry; the others are added.' },
      { heading: 'Check and Import', text: 'Check reads the rows here and lists what to fix; nothing is sent. Import stores every row, or none when one is refused.' },
    ],
  };
}
