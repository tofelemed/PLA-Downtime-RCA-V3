import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** Today's ⓘ of the hierarchy card, word for word (page 48 ruling 10). */
const HIERARCHY_INFO =
  'Organizations, plants, units and assets of the plants you can work in. Units and assets are those of the plant selected in the header.';

/** The one help of the hierarchy card (ruling 10): what it shows, the actions, the search, what is not listed. */
export function hierarchyHelp(): CardHelpContent {
  return {
    eyebrow: 'Plant hierarchy',
    title: 'About the plant hierarchy',
    sections: [
      { heading: 'What it shows', text: `${HIERARCHY_INFO} Another plant’s units show after “Switch to this plant”.` },
      {
        heading: 'Actions',
        terms: [
          { term: 'A unit or asset name', text: 'Opens its page when your roles include that page; Cancel and its way back return here.' },
          { term: 'Edit', text: 'Opens the organization or plant on Organizations & plants and comes back here.' },
          { term: 'Add unit · Add asset', text: 'Open their forms, preset to the plant or unit, and come back here. Add unit shows when your roles include Production units.' },
          { term: 'Switch to this plant', text: 'Changes the selected plant for the whole app.' },
        ],
      },
      { heading: 'Search', text: 'The selected plant’s active units and assets, by code or name, the first 20 of each. Their names open as in the tree and come back to the results.' },
      { heading: 'Not listed here', text: 'Retired units and assets: their lists show them with the status “Retired”.' },
    ],
  };
}
