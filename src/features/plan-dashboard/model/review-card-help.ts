import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The help dialogs of the Review & close and Value cards (owner D10; page 10 rulings 21, 22). */
const EYEBROW = 'Production period';

/** "Approval": the submit checks that left the card, the decisions and the separation of duties. */
export function approvalHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the approval',
    sections: [
      { heading: 'What it shows', text: 'The workflow of the revision shown: recompute, submit and cancel a draft; approve or reject a revision in review; reopen an approved one.' },
      { heading: 'Submit for approval', text: 'Submitting checks codes, unaccounted quantity, tolerance and coverage; unsaved line changes are not submitted. A disabled Submit says what stands in the way.' },
      { heading: 'Approve and reject', text: 'A revision approver approves the revision in review, or returns it with what has to change and the failed lines; the preparer gets a new due time.' },
      { heading: 'Separation of duties', text: 'The submitter, the author of a line and whoever reopened the revision never approve it. A bridge above the unit limit needs a second reviewer, who does not approve it as well.' },
      { heading: 'Reopen for revision', text: 'While the month is open an approved period is reopened as a new draft; the approved figures stay in force until the new revision is approved. In a closing or locked month a correction proposal is used instead.' },
    ],
  };
}

/** "Stop coding" / "Production loss coding": the gate, verification and the lists it opens (downtime-sme O3, D2). */
export function codingHelp(declared: boolean): CardHelpContent {
  const thing = declared ? 'production loss event' : 'stop';
  return {
    eyebrow: EYEBROW,
    title: declared ? 'About production loss coding' : 'About stop coding',
    sections: [
      { heading: 'What it shows', text: `Whether every ${thing} of this period has a reason or “investigation pending”, and how many wait for a supervisor’s verification.` },
      { heading: 'Submission gate', text: `Every ${thing} needs a reason or “investigation pending”, and the coded share must reach the policy target shown in the card. In blocking mode Submit waits for it; in warning mode the card warns only.` },
      { heading: 'Verification', text: 'A supervisor verifies coded entries; verification never blocks submission. Your own coding is skipped when you verify.' },
      { heading: 'Where the counts lead', text: `The uncoded and waiting counts open exactly those ${thing}s in the Event Hub, for this period’s window. A list of overlapping events can include one that began before the period.` },
    ],
  };
}

/** "Deadlines": the stage, the badges and the SLA policy version (page 10 ruling 21). */
export function deadlinesHelp(policyVersion: number | null): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the deadlines',
    sections: [
      { heading: 'What it shows', text: 'When the period must be submitted and approved, how long it has been open, a hold while data is late, and the last return with the corrected submission’s due time.' },
      { heading: 'Badges', text: 'Overdue: the current stage is past its due time. Waiting for data: the clock is paused. Escalated: who acts now. Rejected n×: returned that many times.' },
      ...(policyVersion !== null ? [{ heading: 'Data basis', text: `Due times follow the reconciliation SLA policy version ${policyVersion}, on the plant clock.` }] : []),
    ],
  };
}

/** "Production day <date>": the certification rule for a day period or the day's shifts. */
export function dayHelp(isDay: boolean): CardHelpContent {
  const parts = isDay ? 'the approved period' : 'the approved shifts';
  return {
    eyebrow: EYEBROW,
    title: 'About the production day',
    sections: [
      { heading: 'What it shows', text: `The plant operational day of this period, its ${isDay ? 'period' : 'shifts'} with their workflow, and the day total of ${parts}.` },
      { heading: 'Certification', text: `A manager approver who submitted none of the day’s ${isDay ? 'periods' : 'shifts'} certifies the day once it is ready; the certification records ${parts}’ totals. A later correction reopens the day.` },
      { heading: 'Day accounting', text: 'The day statement carries its own marker and help.' },
    ],
  };
}

/** "Restatement of approved revision n": what a restatement is, the two dates, the treatments, decided once (UI review 10.4, D10). */
export function restatementHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the restatement',
    sections: [
      { heading: 'What it shows', text: 'How this revision changes the approved revision it replaces: the figures before and after, line by line, and the loss value before and after, each in its own valuation view.' },
      { heading: 'Operational date and posting date', text: 'The operational date is the production day the figures describe; it never moves. The posting date is when finance books the change, which can fall in a later month.' },
      { heading: 'Treatment', text: 'How finance books the change: a correction of an error in the approved figures, a change in estimate from new information, another adjustment, or no posting.' },
      { heading: 'Decided once', text: 'A finance approver decides the posting date and the treatment once, and the decision is final. To change it, propose a correction of this period: its new revision gets its own posting.' },
    ],
  };
}

/** "Loss value": the view, the frozen view at approval and the provisional sentence that left the card (ruling 22). */
export function valueHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the loss value',
    sections: [
      { heading: 'What it shows', text: 'What this period’s losses are worth in the display currency (USD unless you switch to IRR).' },
      { heading: 'Valuation view', text: 'One valuation view at a time, never added to another. An approved revision keeps the view it was approved with; "Current policy view" shows today’s policy instead, not approved.' },
      { heading: 'Status', text: 'Approved, reconciled value: the approved revision. Provisional: includes a revision that is not approved.' },
      { heading: 'When figures are missing', text: 'A missing price, policy or exchange rate reads "Not valued" with its reason, never 0; quantities with no price are listed as "Not priced".' },
    ],
  };
}
