import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/**
 * The inbox card's help (page 41 ruling 16): what the list holds and in which order, what the switch leaves out, who sees
 * which records, deciding in the list, where a row leads, and the list's time. `asOf` is the short plant time.
 */
export function inboxHelp({ asOf }: { asOf: string | null }): CardHelpContent {
  const sections: HelpSection[] = [
    {
      heading: 'What it shows',
      text: 'Records waiting for a decision under your approval roles in this plant, oldest first, grouped by workflow. The groups follow their oldest record. 20 records per page; the list refreshes every minute.',
    },
    {
      heading: 'Only what I can decide',
      text: 'On, it leaves out your own requests, which a different approver decides, and the closure of an investigation you took part in. A draft’s author may still retire it, so your own drafts stay listed. Month lock has no requester rule.',
    },
    {
      heading: 'Who sees what',
      text: 'Each workflow’s approval roles at the record’s unit (both units for a plant flow route). Duplicate stops go to everyone who records events. A SuperAdmin sees every record and may decide its own requests; the record then shows “Self-approved (SuperAdmin)”.',
    },
    {
      heading: 'Deciding in the list',
      text: 'A quick decision asks first and shows what changes. Reviews decided with their own form are decided on the approval page. Every rule is checked again when you decide, and a decided record leaves the list for everyone.',
    },
    {
      heading: 'Where a row leads',
      text: 'The title opens the approval page. The link with ↗ opens the record’s own page at the exact item.',
    },
    { heading: 'Elsewhere', text: 'My work holds the periods to prepare and the escalations.' },
  ];
  if (asOf) sections.push({ heading: 'Data basis', text: `As of ${asOf}.` });
  return { eyebrow: 'Pending approvals', title: 'About pending approvals', sections };
}
