import { Link } from 'react-router-dom';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

const sectionEyebrow = 'Configuration';

/** "About organizations" (page 44 ruling 4): the former ⓘ, who changes them and the row's "Add plant". */
export function organizationsHelp(): CardHelpContent {
  return {
    eyebrow: sectionEyebrow,
    title: 'About organizations',
    sections: [
      { heading: 'What it shows', text: 'Companies that own plants: the organizations you can see.' },
      {
        heading: 'Who changes them',
        terms: [
          { term: 'Add', text: 'Super administrators.' },
          { term: 'Edit', text: 'Super administrators and the organization’s administrator; the code never changes after creation.' },
          { term: 'Delete', text: 'Super administrators, only an organization without plants; it cannot be undone.' },
          { term: 'Add plant', text: 'On a row: opens the new plant with this organization chosen.' },
        ],
      },
    ],
  };
}

/**
 * "About plants" (ruling 4, Ask 44.1 (a)): the former ⓘ with today's menu words, the columns, the time zone lock, who
 * changes plants, and the way to Plant settings in the Admin panel.
 */
export function plantsHelp({ showsSites }: { showsSites: boolean }): CardHelpContent {
  return {
    eyebrow: sectionEyebrow,
    title: 'About plants',
    sections: [
      {
        heading: 'What it shows',
        text: 'Plants you administer. Units, assets and products are managed under Configuration › Plant & equipment; people under Administration › User management. New units, assets and products go to the plant selected in the header.',
      },
      {
        heading: 'Columns',
        terms: [
          { term: 'Time zone', text: `Times of the plant are shown in it. ${showsSites ? '“From its sites” when the plant has none of its own.' : '“Not set” when the plant has none.'}` },
          { term: 'Calendar · Week starts', text: 'Chosen with the digits when the plant is created; changed in Plant setup › Plant settings.' },
        ],
      },
      {
        heading: 'Time zone lock',
        text: 'The time zone can change until the plant has production events, signal samples, calculated periods, published shift calendars or generated shifts: their local dates were worked out in it.',
      },
      { heading: 'Who changes them', text: 'Super administrators and organization administrators add and edit plants; super administrators delete them, only an empty plant (no units, no users).' },
      {
        heading: 'Settings of the selected plant',
        text: (
          <Link to="/setup/plant-settings" className="font-medium text-primary hover:underline">
            Plant settings
            <ExitGlyph />
          </Link>
        ),
      },
    ],
  };
}

/** "About sites" (ruling 4, Ask 44.2 (a)): the former ⓘ, the columns, the set-once rule and who changes sites. */
export function sitesHelp(): CardHelpContent {
  return {
    eyebrow: sectionEyebrow,
    title: 'About sites',
    sections: [
      { heading: 'What it shows', text: 'Units are placed on a site. Every site uses the plant’s time zone and production day. Switch plant in the header to see another plant’s sites.' },
      {
        heading: 'Columns',
        terms: [
          { term: 'Default', text: 'Carries the units that name no other site.' },
          { term: 'Time zone · Day starts', text: 'The time zone is always the plant’s; it changes with the plant’s. The day start is today’s start of the production day, set by the plant calendar in force (a calendar version starts its day when a shift starts); “Not set” until the plant has a published calendar.' },
          { term: 'Units', text: 'Units placed on the site.' },
        ],
      },
      { heading: 'Changing a site', text: 'Only the name changes. The day start changes with a new plant calendar version (Setup › Calendars & crews).' },
      { heading: 'Who changes them', text: 'The plant’s administrators, the organization’s administrator and super administrators.' },
    ],
  };
}
