import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/**
 * The one help of each evidence card (page 19 rulings 8, 18 and 21; owner D10): the former ⓘ sentence word for word,
 * then the 5P categories, the evidence request, the verified stamp and the words a missing value reads.
 */
export const EVIDENCE_INFO = 'Photos, documents, notes and historian queries collected for this investigation.';

const EYEBROW = 'Asset reliability';

const FIVE_P: HelpSection = { heading: '5P category', text: 'Parts, Paper, People, Place, Process.' };

const REQUEST: HelpSection = {
  heading: 'Evidence request',
  text: 'Who has to bring what by when. It stays inside the evidence item; it is not a task in Task Management. A request is overdue after its due day ends in plant time: a warning, not an alarm.',
};

export const EVIDENCE_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About evidence',
  sections: [
    { heading: 'What it shows', text: EVIDENCE_INFO },
    { heading: 'By type', text: 'How many of this investigation’s items are of each type; an item whose type was not recorded is counted as “Not recorded”.' },
    FIVE_P,
    REQUEST,
    { heading: 'Verified', text: 'Who verified an item and when are recorded with it.' },
    {
      heading: 'Words for missing values',
      text: '“Not recorded”: no type was recorded. “No request”: nothing was requested. “Not verified”: nobody has checked the item yet.',
    },
  ],
};

export const EVIDENCE_ITEM_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About this evidence item',
  sections: [
    { heading: 'What it shows', text: 'One evidence item: what it is, where it comes from, when it was observed and collected, who verified it, what it supports.' },
    { heading: 'Source', text: 'Where the item comes from: a historian tag, a document number or a photo reference.' },
    { heading: 'Observed and collected', text: 'Observed at: when the fact happened. Collected: who added it and when.' },
    FIVE_P,
    { heading: 'Verified', text: 'Who verified the item and when are recorded when it is marked verified; an item nobody checked reads “Not verified”.' },
    REQUEST,
  ],
};
