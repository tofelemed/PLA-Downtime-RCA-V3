import type { CardHelpContent } from '@/features/ux-kit/card-help';
import type { AttributeRecordType } from '../api/use-custom-attributes';

/** "About custom attributes" (page 46 ruling 9), read under the record page's own name (`eyebrow`). */
export function customAttributesHelp(entityType: AttributeRecordType, eyebrow?: string): CardHelpContent {
  const records = entityType === 'Unit' ? 'units' : 'assets';
  return {
    eyebrow,
    title: 'About custom attributes',
    sections: [
      {
        heading: 'What it shows',
        text: `Plant-defined extra fields of ${records}. Master-data writers change one value at a time; which attributes exist is set in Admin panel › Custom attributes.`,
      },
    ],
  };
}

/**
 * "About data source mappings" (page 46 ruling 10): the former ⓘ without the role code name, and the page named as the
 * menu names it (Connectivity).
 */
export function sourceMappingsHelp(eyebrow?: string): CardHelpContent {
  return {
    eyebrow,
    title: 'About data source mappings',
    sections: [
      { heading: 'What it shows', text: 'Source ids and PI elements that resolve to this record. A super administrator edits the rules on the Connectivity page.' },
      {
        heading: 'Columns',
        terms: [
          { term: 'Matched by', text: 'Exact id, Exact path, Pattern or AF element binding.' },
          { term: 'State', text: 'Active rules resolve incoming data; inactive ones are listed too.' },
        ],
      },
    ],
  };
}
