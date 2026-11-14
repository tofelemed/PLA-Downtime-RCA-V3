import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Admin panel';

/** What the Custom attributes card means, word for word as its ⓘ said it (page 62 ruling 4). */
export const ATTRIBUTES_INFO = 'Extra fields of organizations, plants, units and assets, filled in Master data.';

export function attributesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About custom attributes',
    sections: [
      { heading: 'What it shows', text: ATTRIBUTES_INFO },
      {
        heading: 'Columns',
        terms: [
          { term: 'Applies to', text: 'This plant, the organization, or all plants. A shared attribute changes only by a super administrator.' },
          { term: 'State', text: 'In use: shown in the Master data forms. Hidden: kept with its values, not shown.' },
        ],
      },
      { heading: 'Who can change them', text: 'Plant and organization administrators, super administrators and master-data administrators.' },
    ],
  };
}

/** The attribute page's help: what each part holds and what a value must look like. */
export function attributeHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the field',
    sections: [
      { heading: 'Field', text: 'The level and the internal name are chosen once, when the attribute is added; the display name is the label people see in forms.' },
      { heading: 'Value', text: 'The default value, the position in the form (lower numbers come first) and whether a value is required.' },
      { heading: 'Rules', text: 'What a value must look like.' },
      { heading: 'Deleting', text: 'Every value entered for this attribute is deleted too. Switch it off (not in use) to keep the values.' },
    ],
  };
}
