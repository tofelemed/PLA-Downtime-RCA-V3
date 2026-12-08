import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

const EYEBROW = 'Assets';
const PAGE = 'Asset';

const TYPE_USE = 'The asset’s class. The stop policy’s micro-stop thresholds per asset class and the failure dictionary’s classes use it.';
const CRITICALITY_USE =
  'The RCA trigger policy treats the criticalities it names as critical and halves their production limits; RCA policy lists them.';

/** The one help of the asset list card (page 47 ruling 9): what it shows, the columns and what reads them, filters, who changes assets. */
export function assetListHelp(): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: 'The plant’s assets, active ones by default, 20 per page in the chosen order. A row opens the asset.' },
    {
      heading: 'Columns',
      terms: [
        { term: 'Code · Name', text: 'The asset’s code, unique in the plant, and its name.' },
        { term: 'Unit', text: 'The production unit it belongs to; left out when the band shows one unit.' },
        { term: 'Type', text: TYPE_USE },
        { term: 'Criticality', text: CRITICALITY_USE },
        { term: 'Status', text: 'Active or retired; shown when both are listed.' },
      ],
    },
    { heading: 'Filters', text: 'Unit, search (code or name), status and order; they stay in the address.' },
    { heading: 'When a value is missing', text: '“Not set”: the type or criticality was never recorded.' },
    { heading: 'Who may change assets', text: 'Master-data administrators and manager approvers.' },
  ];
  return { eyebrow: EYEBROW, title: 'About the asset list', sections };
}

/** The one help of the Details card (page 47 rulings 11, 18): the plant's sentence (was its ⓘ) joins the fields. */
export function assetDetailsHelp({ isNew }: { isNew: boolean }): CardHelpContent {
  const plant = isNew
    ? 'The record is created in this plant, the one selected in the header. Choosing another plant switches the whole app after a confirmation.'
    : 'The plant selected in the header. An asset never moves plant.';
  const sections: HelpSection[] = [
    { heading: 'What an asset is', text: 'A piece of equipment under one production unit. Stops, failures and investigations may name it.' },
    {
      heading: 'Fields',
      terms: [
        { term: 'Plant', text: plant },
        { term: 'Code', text: 'Unique in this plant.' },
        { term: 'Production unit', text: 'Required; an asset belongs to one unit of the plant.' },
        { term: 'Asset type', text: 'The asset’s class for the micro-stop thresholds and the failure dictionary.' },
        { term: 'Criticality', text: 'Critical, High, Medium or Low, or not set. The RCA trigger policy names which of them count as critical.' },
        { term: 'Operating status', text: 'Recorded as text; no calculation reads it.' },
      ],
    },
    { heading: 'When a value is missing', text: '“Not set”: the value was never recorded. Saving keeps it empty until someone chooses one.' },
  ];
  if (!isNew) {
    sections.push({ heading: 'Retiring', text: 'Events and investigations keep the asset; it can no longer be chosen for new records. “Restore asset” brings it back.' });
  }
  return { eyebrow: PAGE, title: 'About assets', sections };
}

/** The custom attributes card of an asset (page 47 ruling 14). */
export function assetAttributesHelp(): CardHelpContent {
  return {
    eyebrow: PAGE,
    title: 'About custom attributes',
    sections: [
      { heading: 'What it shows', text: 'Extra fields your plant defines for assets, with this asset’s values.' },
      { heading: 'Which fields exist', text: 'Administrators define them in the Admin panel’s attribute definitions.' },
      { heading: 'Editing', text: 'Master-data writers change one value at a time with its pencil. “Not set”: no value was recorded.' },
    ],
  };
}
