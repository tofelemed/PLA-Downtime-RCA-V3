import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * "About source status rules" (page 57 ruling 5): today's ⓘ word for word, then how it is used, the states, the roles.
 * The card is titled "Sources" (UI review 57.3), so the help names its title itself.
 */
export const STATUS_RULES_HELP: CardHelpContent = {
  eyebrow: 'Source status rules',
  title: 'About source status rules',
  sections: [
    {
      heading: 'What it shows',
      text: 'Which status of each source system marks its released (authorized final) record. Imports use the approved version in force when the record arrives; a later version never re-evaluates stored records. Production accounting approves as the source owner, never the author.',
    },
    {
      heading: 'How it is used',
      text: "When a record is imported, its source's version in force decides whether the record is released. Only released records can become period actuals. A new version applies to records imported after it, never to stored ones.",
    },
    {
      heading: 'States',
      terms: [
        { term: 'Waiting for the source owner', text: 'A draft: it applies once a source owner other than its author approves it.' },
        { term: 'In force', text: 'The approved version imports of this source use now.' },
        { term: 'Approved, not yet in force', text: 'Approved, with a start still ahead.' },
        { term: 'Ended', text: 'Approved, and replaced by a later version.' },
        { term: 'Retired', text: 'A draft that never applies; who retired it and why are kept with it.' },
      ],
    },
    {
      heading: 'Who does what',
      text: 'Production accountants draft here; integration administrators draft through the API, because this page opens only for source owners and SuperAdmins. Production accounting approves, never the author; a SuperAdmin may approve its own draft, marked "Self-approved (SuperAdmin)". The author or a source owner retires a draft with a reason; for an integration administrator\'s draft, a source owner or a SuperAdmin retires it here.',
    },
    {
      heading: 'API and file imports',
      text: "Plants got a first version for API and file imports (COMPLETED and RELEASED released); the source owner should replace it if the source's own workflow says otherwise.",
    },
  ],
};
