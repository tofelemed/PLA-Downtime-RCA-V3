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
