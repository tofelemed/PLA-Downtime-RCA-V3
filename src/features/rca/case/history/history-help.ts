import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The History card's help (page 19 rulings 8 and 42): what it lists, how a change reads, and data repairs. */
export const HISTORY_HELP: CardHelpContent = {
  title: 'About history',
  sections: [
    { heading: 'What it shows', text: 'Every change to this investigation, newest first, with who made it and when (plant time).' },
    {
      heading: 'How a change reads',
      text:
        'The change in words, then short values as before → after, long texts by their length, and "Changed:" for the other parts and fields. ' +
        'Changes to evidence items and recommendations name the item; older entries say when which item changed was not recorded.',
    },
    { heading: 'Data repairs', text: 'A repair that changed the investigation shows as "System (data repair)" with its reason.' },
  ],
};
