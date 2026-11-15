import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { selfApprovalNote } from '@/features/ux-kit/format/self-approval-note';

/** "About source priority" (page 58 ruling 6): today's ⓘ word for word, then how a version is used, scope, states, roles. */
export function sourcePriorityHelp(isSuperAdmin: boolean): CardHelpContent {
  return {
    eyebrow: 'Source priority',
    title: 'About source priority',
    sections: [
      {
        heading: 'What it shows',
        text: `Which measurement source counts for a unit's output, best first. A new version is a draft by the integration owner or production accounting; it applies only once production accounting approves it.${selfApprovalNote(isSuperAdmin, 'version')} Periods already calculated keep their version until they are recalculated.`,
      },
      {
        heading: 'How a version is used',
        lines: [
          'The best-ranked source with usable samples counts.',
          "A lower rank stands in only under the version's conditions, and the period's actuals carry a substitution flag.",
          'A source at another boundary stands in only when its record already includes the stock change.',
          'Approval puts the version in force from the approval instant, unless a commissioning backdate was approved.',
          'Calculated periods keep their version until they are recalculated.',
        ],
      },
      { heading: 'Scope', text: "A unit's own version overrides the plant-wide version for that unit; the plant-wide version then reads \"Not used for\" the unit." },
      {
        heading: 'States',
        terms: [
          { term: 'Waiting for production accounting', text: 'A draft: it applies once production accounting, not its author, approves it.' },
          { term: 'In force', text: 'The approved version its scope uses now.' },
          { term: 'Approved, not yet in force', text: 'Approved, with a start still ahead.' },
          { term: 'Ended', text: 'Approved, and replaced by a later version.' },
          { term: 'Rejected', text: 'Production accounting declined it; the reason is on its decision line.' },
        ],
      },
      { heading: 'Declared units', text: 'On a declared unit, period accounting takes the actual the OT system declares; this priority gives the measured output only when that actual is missing, and the period is then flagged.' },
      {
        heading: 'Who does what',
        text: 'Production accountants draft here; integration administrators draft through the API, because this page opens only for production accounting and SuperAdmins. Production accounting approves or rejects, never the author: a draft that should not apply is rejected with a reason.',
      },
    ],
  };
}
