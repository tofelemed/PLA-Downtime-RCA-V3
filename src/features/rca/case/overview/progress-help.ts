import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * The Progress card's help (page 19 rulings 8 and 11, Ask 6 A): the step rules that used to sit under each step, word for
 * word, and why the checklist is a guide while the Workflow card holds the gate.
 */
export const PROGRESS_HELP: CardHelpContent = {
  title: 'About progress',
  sections: [
    { heading: 'What it shows', text: 'Where the investigation stands and what it has so far; the checklist is a guide and blocks nothing.' },
    {
      heading: 'How the steps are read',
      terms: [
        { term: 'Definition', text: 'Problem statement, team charter and at least one team member.' },
        { term: 'Data collection', text: 'At least one evidence item.' },
        { term: 'Analysis', text: 'Logic tree or an analysis tool, then the root cause.' },
        { term: 'Actions', text: 'At least one action, and every action that is not cancelled is done.' },
        { term: 'Closure', text: 'Request closure once the actions are done with evidence and verified; an independent manager approves it.' },
      ],
    },
    {
      heading: 'A guide, not the gate',
      text: 'The steps are read from what the investigation holds on this page. The rules that allow or block a move are listed in the Workflow card, in the words the app checks them with.',
    },
  ],
};
