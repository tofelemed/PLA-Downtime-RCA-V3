import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { REALIZED_SCALING } from '../../model/realized-difference';

/** The Actions card's former ⓘ, word for word. */
const ACTIONS_INFO = 'Owned actions with due dates, verified against a baseline after their window.';

/**
 * "About actions" on the investigation (page 19 rulings 8, 34): separation of duties, owner access, the verification
 * states, the frozen thresholds, the verdict rules, the realised difference and the baseline correction.
 */
export function actionsHelp(): CardHelpContent {
  return {
    eyebrow: 'Investigation',
    title: 'About actions',
    sections: [
      { heading: 'What it shows', text: `${ACTIONS_INFO} Each row: title, status, verification and the facts; "Evidence & effectiveness" holds the completion, baseline, verdict and realised difference.` },
      {
        heading: 'Done',
        text: 'Needs the type of action and the evidence it calls for. Someone other than the owner checks the evidence and marks it done: the named verifier when there is one (separation of duties). SuperAdmin may mark their own action done; it is then marked self-decided.',
      },
      {
        heading: 'Owners',
        text: 'An owner who is not a reliability engineer or manager approver moves their own action between open and in progress and records its evidence. Other rows show their status without a control.',
      },
      {
        heading: 'Verification',
        terms: [
          { term: 'No verification planned', text: 'No verification window end or no baseline metric is set.' },
          { term: 'Verification window open', text: 'The window has not ended yet.' },
          { term: 'Verification due', text: 'The window has ended. The app verifies due actions every hour; a reliability engineer or manager approver can run "Verify now" at once.' },
          { term: 'Verdict', text: 'Effective, Not effective or Not enough evidence yet, once verified.' },
        ],
      },
      {
        heading: 'Thresholds',
        text: 'The baseline is counted from the same-mode history before the verification window, on the same assets and failure mode. The required reduction and the minimum run hours are frozen from the RCA policy when the verification is planned; the policy version is named under the baseline.',
      },
      {
        heading: 'Verdict',
        text: 'Effective when the same-mode rate per 1,000 run hours falls by at least the required share over at least the minimum run hours; with a high consequence any repeat counts as not effective. Not enough evidence yet while the run hours or the state-data coverage fall short. Run time is known state time; time without state data never counts. The reasons are shown as recorded.',
      },
      { heading: 'Realized', text: `What was observed in the verification window against what the baseline expected: fewer or more recurrences (or less or more downtime) than expected, or as expected. ${REALIZED_SCALING}` },
      {
        heading: 'Baseline correction',
        text: 'Proposed with a reason by a reliability engineer or manager approver, and decided by a manager approver who did not propose it. SuperAdmin may approve their own correction. An approved correction stays in force until a newer one is approved: while a newer one waits, or after it is rejected, the verdict and the realized difference keep using it. Each result says which baseline it was worked out from.',
      },
    ],
  };
}
