import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import type { ProductAvailability } from '../api/master-data-types';

/** Today's ⓘ of the product list, word for word (page 49 ruling 3). */
const PRODUCTS_INFO =
  "Products belong to the organization and are shared by its plants, unless kept to one plant. Production profiles and plans use the plant's own products.";

/** The two availability hints, word for word: they stay under the radios on Create and in the help (ruling 9). */
export const AVAILABILITY_HINT: Readonly<Record<ProductAvailability, string>> = {
  organization: 'Every plant of the organization sees this product. Production profiles and plans need a product of their own plant.',
  plant: 'Only this plant sees the product; it can be used in production profiles and plans.',
};

/** Today's ⓘ of the legacy values (ruling 10), with the valuation rates named. */
const LEGACY_INFO =
  'Kept from the previous version; calculations do not use them. Rates and ideal times come from production profiles, and money values from the valuation rates on Profiles & rates. The standard cost’s currency was never recorded.';

/** The one help of the product list card (ruling 3). */
export function productListHelp(): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: `${PRODUCTS_INFO} Active ones by default, 20 per page in the chosen order. A row opens the product.` },
    {
      heading: 'Columns',
      terms: [
        { term: 'Unit of measure', text: 'As recorded; “Not set” when none was.' },
        {
          term: 'Available to',
          text: '“This plant only” products can be used in production profiles and plans. “All plants of the organization” products are seen by every plant and cannot be used there.',
        },
        { term: 'Status', text: 'Active or retired; shown when both are listed.' },
      ],
    },
    { heading: 'Filters', text: 'Search (code or name), status and order; they stay in the address.' },
    { heading: 'Who may change products', text: 'Master-data administrators and manager approvers.' },
  ];
  return { eyebrow: 'Products', title: 'About the product list', sections };
}

/** The one help of the Details card (ruling 9): what a product is, availability, fields, legacy values, retiring. */
export function productDetailsHelp({ shared, isNew }: { shared: boolean; isNew: boolean }): CardHelpContent {
  const plantTerm = isNew
    ? { term: 'Plant', text: 'The record is created in this plant, the one selected in the header. Choosing another plant switches the whole app after a confirmation.' }
    : { term: 'Plant · Organization', text: 'The plant selected in the header, or the organization for a product shared by all its plants.' };
  const fieldTerms = [
    ...(isNew ? [plantTerm] : []),
    { term: 'Code', text: 'Unique across the organization’s products.' },
    { term: 'Unit of measure', text: 'Recorded as text.' },
  ];
  const sections: HelpSection[] = [
    { heading: 'What a product is', text: 'A grade the plant makes, named in production profiles, rates, plans and periods.' },
    {
      heading: 'Available to',
      text: 'Set when the product is created and never changed afterwards. Only “This plant only” products can be used in production profiles and plans; “All plants of the organization” products are shared and seen by every plant.',
      terms: [
        { term: 'This plant only', text: AVAILABILITY_HINT.plant },
        { term: 'All plants of the organization', text: AVAILABILITY_HINT.organization },
        // UI review 49.2: an existing product has no owner field; the term moves here, beside the band's badge
        ...(isNew ? [] : [plantTerm]),
      ],
    },
    { heading: 'Fields', terms: fieldTerms },
  ];
  if (!isNew) sections.push({ heading: 'Legacy values', text: LEGACY_INFO });
  if (!isNew) {
    const where = shared ? ' in any plant of the organization' : '';
    sections.push({ heading: 'Retiring', text: `Profiles, plans and periods keep the product; it can no longer be chosen for new records${where}.` });
  }
  return { eyebrow: 'Product', title: 'About products', sections };
}
