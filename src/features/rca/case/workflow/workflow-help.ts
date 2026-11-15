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
 * The Workflow card's help (page 19 rulings 8, 13–15): the old ⓘ word for word, the moves and who makes them, the
 * approver's independence, the frozen verdict and the run-hour note.
 */
export const WORKFLOW_HELP: CardHelpContent = {
  title: 'About the workflow',
  sections: [
    { heading: 'What it shows', text: 'Investigation → monitoring of the actions → closure approval. SuperAdmin may approve their own investigation; other approvers must be independent.' },
    {
      heading: 'Moves',
      terms: [
        { term: 'Start, analyse, go back', text: 'Draft → In progress → Analysis, and back: reliability engineers and manager approvers.' },
        { term: 'Accept the investigation', text: 'The accept checks listed in the card must be met; the team is locked from then on and the actions are monitored.' },
        { term: 'Request closure', text: 'Actions done with evidence or cancelled, effectiveness verified, residual risk written; the verdict is frozen.' },
        {
          term: 'Approve, reject, reopen',
          text: 'An independent manager approver, never the creator, the team lead, a team member, the closure requester or a past investigator. Rejecting and reopening need a reason.',
        },
      ],
    },
    { heading: 'Effectiveness', text: EFFECTIVENESS_HELP },
    { heading: 'Residual risk', text: RESIDUAL_RISK_HINT },
    { heading: 'Reason', text: 'Required to go back, reject or reopen: say why, in a sentence.' },
    { heading: 'Thresholds', text: THRESHOLDS_HELP },
  ],
};
