import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The grade-change choices, word for word: the card shows the title alone, the "?" both (ruling 12). */
/** Decision 20 (5.1): grade changes follow market demand, so a new version can only count them against the plan. */
export const TRANSITION_CHOICES = [
  {
    value: 'loss',
    title: 'Count the allowance against the plan',
    text: 'Grade changes follow market demand and are not in the plan. Grade-change time within the approved standard is a transition loss within standard; time beyond it is a transition loss over standard.',
  },
] as const;

/** How a version recorded before decision 20 reads: the plan target already deducted standard grade changes. */
export const STORED_PLANNED_CHOICE = {
  title: 'Deducted in the plan (old setting)',
  text: 'A version recorded before grade changes left the plan: the plan target already allows for grade changes within their standard and only the overrun counts against the plan. A new version can only count grade changes against the plan.',
} as const;

/** The two-person rule of a new version (C02), the subtitle of every "Propose" dialog. */
export const DRAFT_LINE = 'A draft until a second manager approver approves it';

/** The declared basis, one line (SME S9): stops add no loss line there. */
const DECLARED = "On a declared plant the day's loss is the shortfall the OT system declares; this changes the stop figures only.";

/** "?" of the policy version (hard rules only, owner 14 Dec 2026): what a version covers, who approves it, from when. */
export function versionHelp(): CardHelpContent {
  return {
    title: 'Policy versions',
    sections: [
      { heading: 'One version for the three cards', text: 'A new version covers the whole policy of the scope chosen; the fields of the other cards are kept.' },
      {
        heading: 'Approval',
        text: 'A manager approver drafts it and a second manager approver approves it (a SuperAdmin may approve its own). It is in force from its approval, or from a past instant while commissioning when no figure of the scope was calculated from then on. Periods already calculated keep the version they used.',
      },
    ],
  };
}

/** "?" of Stop detection: the settings as rules and how stops are derived. */
export function stopEngineHelp(): CardHelpContent {
  return {
    title: 'Stop detection',
    sections: [
      {
        heading: 'Settings',
        terms: [
          { term: 'Stop debounce', text: 'Shorter stop occurrences are chatter.' },
          { term: 'Restart confirmation', text: 'Shorter running between stops is not a restart.' },
          { term: 'Duplicate merge tolerance', text: 'One stop recorded twice; unique pairs from two sources merge automatically when allowed, others are suggested.' },
          { term: 'Incident grouping window', text: 'Repeat stops of one asset and reason form one incident, counted once in MTBF.' },
        ],
      },
      {
        heading: 'How stops are derived',
        text: 'Stopped, faulted and starved or blocked states become stops of their class; reduced output becomes a slowdown. Running and not scheduled give nothing; unknown time is never a stop. Derived stops keep the settings they were derived with.',
      },
    ],
  };
}

/** "?" of Micro-stops and trips: the threshold rule, where micro-stops count, trips, declared plants. */
export function microStopHelp(): CardHelpContent {
  return {
    title: 'Micro-stops and trips',
    sections: [
      {
        heading: 'Threshold',
        text: "A stop shorter than the threshold is a micro-stop. An asset-class threshold replaces the unit's for assets of that class; 0 makes every stop of the class an event. The whole occurrence is measured.",
      },
      {
        heading: 'Where micro-stops count',
        text: 'In running time as a performance loss; not in the stop count and not an MTBF failure. Total downtime includes them; breakdowns leave them out unless Micro-stops is ticked.',
      },
      { heading: 'Trip reasons', text: 'A stop coded with a trip reason is always an availability event, never a micro-stop, whatever its length.' },
      { heading: 'Declared plants', text: DECLARED },
    ],
  };
}

/** "?" of the grade-change allowance: both choices word for word and declared plants. */
export function allowanceHelp(): CardHelpContent {
  return {
    title: 'Grade-change allowance',
    sections: [
      { heading: 'The choices', terms: [...TRANSITION_CHOICES, STORED_PLANNED_CHOICE].map((choice) => ({ term: choice.title, text: choice.text })) },
      { heading: 'Declared plants', text: "On a declared plant the day's loss is the shortfall the OT system declares; this choice applies to computed periods only." },
    ],
  };
}
