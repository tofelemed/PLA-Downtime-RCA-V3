import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

const CODE_TERM = { term: 'Code', text: 'Short and unique, e.g. HDPE-1. It never changes after creation: history and integrations refer to it.' };

const WEEK_TERM = { term: 'First day of the week', text: 'Automatic: Saturday for Asia/Tehran, otherwise Monday. Weekly trends and reports group the days from it.' };
const ZONE_TERM = { term: 'Time zone', text: 'Times of this plant are shown in it; it locks once the plant has data.' };

/**
 * "About plants" on the plant forms (page 44 rulings 10, 11): what each field means and, on the create form, what
 * happens after saving (the edit form has no week start and no result dialog).
 */
export function plantFormHelp(creating: boolean): CardHelpContent {
  const fields: HelpSection = { heading: 'Fields', terms: creating ? [CODE_TERM, ZONE_TERM, WEEK_TERM] : [CODE_TERM, ZONE_TERM] };
  const after: HelpSection = { heading: 'After saving', text: 'The result offers “Switch to <plant>”: units, assets and products are created in the plant selected in the header.' };
  return { eyebrow: 'Configuration', title: 'About plants', sections: creating ? [fields, after] : [fields] };
}

/** "About organizations" on the organization forms (rulings 10, 11). */
export function organizationFormHelp(creating: boolean): CardHelpContent {
  const fields: HelpSection = { heading: 'Fields', terms: [CODE_TERM] };
  const after: HelpSection = { heading: 'After saving', text: 'The result offers “Add a plant”: plants hold the units, users and data.' };
  return { eyebrow: 'Configuration', title: 'About organizations', sections: creating ? [fields, after] : [fields] };
}
