import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** What the residual risk field asks for: its hint under the field and its part of the help (page 19 ruling 9). */
export const RESIDUAL_RISK_HINT = 'How the risk that remains is accepted or handled, e.g. spare seal kept on site, monthly vibration check.';

/** What the reason field asks for: its hint under the field (page 19 ruling 9). */
export const REASON_HINT = 'Required for these moves: say why, in a sentence.';

/** The reason field's label on the investigation's own page, for every move that asks for a reason (page 19 ruling 9). */
export const REASON_LABEL = 'Reason (to go back, reject or reopen)';

/**
 * The reason field's label and hint naming only the moves offered (UI review 42.11): "Reason (to reject the closure)",
 * "Required to reject the closure: say why, in a sentence.".
 */
export function reasonWordsFor(purposes: readonly string[]): { label: string; hint: string } {
  const words = [...new Set(purposes)].join(' or ');
  return { label: `Reason (${words})`, hint: `Required ${words}: say why, in a sentence.` };
}

/** How the effectiveness verdict is read and frozen; also in the approval page's decision help (UI review 42.8). */
export const EFFECTIVENESS_HELP =
  'While the investigation is open the verdict is read from the verified actions so far; it is frozen when closure is requested, and the approver decides on the frozen verdict.';

/** The run-hour note under the residual risk; also in the approval page's decision help (UI review 42.8). */
export const THRESHOLDS_HELP =
  "Each action's thresholds are frozen when its verification is planned; the note under the residual risk says when today's RCA policy asks for other ones.";

/**
 * The Workflow card's "?" (owner 16 Dec 2026: rules only, a few short lines): what each move needs, the approver's
 * independence, what is frozen and when.
 */
export const WORKFLOW_HELP: CardHelpContent = {
  title: 'Workflow rules',
  sections: [
    {
      heading: 'Moves',
      lines: [
        'Accept: the accept checks in the card are met; the team is locked.',
        'Request closure: actions done with evidence or cancelled, effectiveness verified, residual risk written; the verdict is frozen.',
        'Approve, reject, reopen: an independent manager approver (never the creator, lead, a member, the closure requester or a past investigator); SuperAdmin may decide alone, marked self-decided. Reject and reopen need a reason.',
        "Each action's thresholds are frozen when its verification is planned.",
      ],
    },
  ],
};
