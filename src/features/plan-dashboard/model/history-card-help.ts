import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The help dialogs of the History & exports cards (owner D10: one help button per card). */
const EYEBROW = 'Production period';

/** "Revision history": what each row records and who "By" names. */
export function revisionHistoryHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the revision history',
    sections: [
      { heading: 'What it shows', text: 'Every workflow action on this period’s revisions, newest first: when it happened, the action, the state change and the reason given.' },
      { heading: 'Actions', text: 'Recalculated: a new accounting run of the draft. Stale: inputs changed after submission, so the revision is recalculated and submitted again. Reopened for revision: an approved period opened as a new draft; the approved figures stay in force until the new revision is approved.' },
      { heading: 'By', text: '“You” is you. “System” names the automatic step that acted, such as the accounting run. A self-decision mark shows a decision on the decider’s own work, which only a super administrator can make; it is recorded.' },
    ],
  };
}

/** "Change proposals": late input changes of an approved period and the two ways to correct one. */
export function changeProposalsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About change proposals',
    sections: [
      { heading: 'What it shows', text: 'Changes to the inputs of this approved period that arrived after its approval, such as an edited loss event, with the figures and the loss value before and after.' },
      { heading: 'Decisions', text: 'A revision approver accepts a change, which opens a new draft revision with the new inputs, or dismisses it. Either way the approved figures stay in force until a new revision is approved. Whoever proposed a manual correction does not decide it.' },
      { heading: 'Correcting an approved period', text: 'While the month is open, use “Reopen for revision…” in Review & close. In a closing or locked month, production accounting and plant management propose a correction here instead.' },
      { heading: 'States', text: 'Open: waiting for a decision. Accepted or Dismissed: decided; the decision and its reason are in the revision history.' },
    ],
  };
}

/** "Export approved loss lines": approved content only, the formats and how a copy is checked. */
export function exportHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the export',
    sections: [
      { heading: 'What it shows', text: 'The approved revision’s loss lines as a file that does not change: CSV for spreadsheets, PDF for reading and filing.' },
      { heading: 'Approved figures only', text: 'Exports carry approved figures only. While another revision is shown, the buttons say how to reach the approved one (“Approved revision” in the band).' },
      { heading: 'The file', text: 'The file is prepared in the background and Download appears when it is ready. Dates follow the plant calendar and money the display currency. “Details” shows the file checksum (SHA-256), so a copy can be checked against the original.' },
    ],
  };
}
