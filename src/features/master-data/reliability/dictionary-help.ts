import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** What the dictionary is, today's ⓘ sentence of its card word for word (page 50 ruling 9). */
export const DICTIONARY_INFO = "Failure codes (ISO 14224) that maintenance uses to describe a stop's technical failure. A retired entry is no longer offered; recorded stops keep it.";

/** "About the failure dictionary": what it shows, the six lists, pending entries, an empty dictionary, writes. */
export function dictionaryHelp(): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About the failure dictionary',
    sections: [
      { heading: 'What it shows', text: `${DICTIONARY_INFO} The entries in force, 20 per page, filtered by the band.` },
      {
        heading: 'Lists',
        terms: [
          { term: 'Equipment class', text: 'With the asset types it covers.' },
          { term: 'Maintainable item · Failure mode', text: 'Belong to one equipment class, or to every class.' },
          { term: 'Failure mechanism · Failure cause · Detection method', text: 'For every class.' },
        ],
      },
      { heading: 'Pending entries', text: '"(pending)" marks the choice to use while the failure is not known yet.' },
      { heading: 'When the dictionary is empty', text: "A stop's failure fields stay free text until the plant imports its codes." },
      {
        heading: 'Who changes it',
        text: 'Master-data administrators and manager approvers add, import and retire entries. Reliability engineers validate failure detail on stops against it and read it here.',
      },
    ],
  };
}

/** "About the import" on the Expected columns card: what Check and Import do and who imports. */
export function dictionaryImportHelp(): CardHelpContent {
  return {
    eyebrow: 'Failure dictionary',
    title: 'About the import',
    sections: [
      { heading: 'Check and Import', text: 'Check reads the rows and lists problems; nothing is stored. Import stores all rows or none. Changed entries get a new version; entries missing from the file are kept.' },
      { heading: 'Who imports', text: 'Master-data administrators and manager approvers.' },
    ],
  };
}
