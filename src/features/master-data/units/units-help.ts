import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';

const COLUMNS: readonly HelpTerm[] = [
  { term: 'Code', text: 'Unique in this plant; rate import files name the unit by it.' },
  { term: 'Name', text: 'Opens the unit.' },
  { term: 'Unit of measure', text: 'The quantity unit of the unit’s production, e.g. t; profiles, products and output signals should use the same.' },
  { term: 'Description', text: 'Free text; the whole text on hover.' },
  { term: 'Status', text: 'Shown with “Active and retired units”.' },
];
const SITE: HelpTerm = { term: 'Site', text: 'When the plant has more than one site: it sets the unit’s time zone and production day start.' };

/**
 * "About production units" (page 45 ruling 5): what a unit is, its columns (the Site column only when the list shows
 * it), active and retired, order and paging, who changes units.
 */
export function unitsHelp({ showSite }: { showSite: boolean }): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About production units',
    sections: [
      {
        heading: 'What a unit is',
        text: 'The scope that plans, profiles, periods, events, assets and source mappings refer to. For loss accounting, the unit whose production is accounted, by its site’s production day.',
      },
      { heading: 'Columns', terms: showSite ? [...COLUMNS, SITE] : COLUMNS },
      {
        heading: 'Active and retired',
        text: 'A retired unit keeps its history and can no longer be chosen for new records; a unit with active assets cannot be retired. Restore a retired unit on its page.',
      },
      { heading: 'Order and paging', text: '20 per page, in the band’s sort order.' },
      { heading: 'Who changes units', text: 'Master-data administrators add and change units; plant administrators read them.' },
    ],
  };
}
