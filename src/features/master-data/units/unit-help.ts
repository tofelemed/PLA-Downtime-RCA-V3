import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';

/** The unit page's cards read their help under the page's own name (pages 43–63 C-1). */
export const UNIT_PAGE_NAME = 'Production unit';

const SITE: HelpTerm = { term: 'Site', text: 'Sets the unit’s time zone and production day start. Sites are managed under Configuration › Organizations & plants.' };
const PLANT_DAY: HelpTerm = { term: 'Plant time zone and production day', text: 'The plant’s: the unit’s production days are counted in them.' };

/**
 * "About production units" on the Details card (page 46 ruling 7): what a unit is, its fields (the former Site ⓘ
 * sentence, with today's menu words), retire and restore, who changes units.
 */
export function unitDetailsHelp({ showsSites }: { showsSites: boolean }): CardHelpContent {
  return {
    eyebrow: UNIT_PAGE_NAME,
    title: 'About production units',
    sections: [
      {
        heading: 'What a unit is',
        text: 'The scope that plans, profiles, periods, events, assets and source mappings refer to. A unit is created in the plant selected in the header and never moves to another plant.',
      },
      {
        heading: 'Fields',
        terms: [
          { term: 'Code', text: 'Unique in this plant, e.g. EXT-LINE-3. Rate import files name the unit by it.' },
          showsSites ? SITE : PLANT_DAY,
          { term: 'Quantity unit and rates', text: 'Not unit fields: each production profile of the unit sets its quantity unit, rates and ideal times.' },
        ],
      },
      {
        heading: 'Retire and restore',
        text: 'Retiring removes the unit’s shifts and periods after now; history stays. Events, plans and profiles keep a retired unit; it can no longer be chosen for new records. A unit with active assets, or with an approved period after now, cannot be retired. Restore brings it back; its shifts and periods are generated again.',
      },
      { heading: 'Who changes units', text: 'Master-data administrators; plant administrators read them.' },
    ],
  };
}

/** "About the assets of this unit" (ruling 8). */
export function unitAssetsHelp(): CardHelpContent {
  return {
    eyebrow: UNIT_PAGE_NAME,
    title: 'About the assets of this unit',
    sections: [
      { heading: 'What it shows', text: 'The active assets under this unit, 20 per page, by code. Retired assets are on the asset list with “Active and retired”.' },
      {
        heading: 'Columns and actions',
        terms: [
          { term: 'Criticality', text: 'The plant’s classification of the asset.' },
          { term: 'Add asset', text: 'Opens a new asset preset to this unit; saving or cancelling comes back here.' },
        ],
      },
    ],
  };
}
