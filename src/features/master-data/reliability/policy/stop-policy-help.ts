import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

const EYEBROW = 'Configuration';

/** Today's ⓘ sentences of the three cards, word for word (page 51 ruling 5). */
export const STOP_ENGINE_INFO = 'How stops are derived from the unit state. Existing derived events keep their recorded settings.';
export const MICRO_STOP_INFO = 'Stops shorter than the threshold stay in running time and reduce performance; a process trip is always an availability event.';
/** Today's side-panel ⓘ sentence. */
export const NEW_VERSION_INFO = 'Saving sends a new version for approval. Periods already calculated keep the version they used.';

/** The grade-change choices, word for word: the card shows the title alone, the help both (ruling 12). */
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

/** The part every card shares: what recording a version does, who records it and when it applies (Ask 51.4). */
const RECORDING: HelpSection = {
  heading: 'Recording a version',
  text: `A new version of the whole policy, for the scope chosen; the fields of the other cards are kept. A manager approver drafts it and a second manager approver approves it (a SuperAdmin may approve its own); it is in force from its approval, or from a past instant while commissioning when no figure of the scope was calculated from then on. ${NEW_VERSION_INFO}`,
};

/** "About stop detection" (UI review 51.2): what it shows, each setting, how stops are derived, the preview, recording. */
export function stopEngineHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About stop detection',
    sections: [
      { heading: 'What it shows', text: STOP_ENGINE_INFO },
      {
        heading: 'Settings',
        terms: [
          { term: 'Stop debounce', text: 'Shorter stop occurrences are chatter.' },
          { term: 'Restart confirmation', text: 'Shorter running between stops is not a restart.' },
          { term: 'Duplicate merge tolerance · Merge automatically', text: 'One stop recorded twice; unique pairs from two sources merge, others are suggested.' },
          { term: 'Incident grouping window', text: 'Repeat stops of one asset and reason form one incident, counted once in MTBF.' },
        ],
      },
      {
        heading: 'How stops are derived',
        text: 'Stopped, faulted and starved or blocked states become stops of their class; reduced output becomes a slowdown. Running and not scheduled give nothing; unknown time is never a stop.',
      },
      { heading: 'Preview', text: 'Tries the settings in force on stored state samples of a unit over at most 7 days; nothing is written.' },
      RECORDING,
    ],
  };
}

/** "About micro-stops and trips": what it shows, how the threshold is chosen, where it shows, trips, declared plants. */
export function microStopHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About micro-stops and trips',
    sections: [
      { heading: 'What it shows', text: MICRO_STOP_INFO },
      {
        heading: 'How the threshold is chosen',
        text: "An asset-class threshold replaces the unit's for assets of that class; 0 makes every stop of the class an event. The whole occurrence is measured, not the part inside a window.",
      },
      {
        heading: 'Where it shows',
        text: 'Micro-stops stay in running time as a performance loss, are not in the stop count and are not an MTBF failure. Total downtime includes them; breakdowns leave them out unless Micro-stops is ticked.',
      },
      { heading: 'Trip reasons', text: 'A stop coded with a trip reason is always an availability event, never a micro-stop, whatever its length. A code the library no longer knows is kept until it is removed.' },
      { heading: 'Declared plants', text: "The day's loss is the shortfall the OT system declares; stops add no loss line, so the threshold changes the stop figures only." },
      RECORDING,
    ],
  };
}

/** "About the grade-change allowance": both choices word for word, declared plants, recording. */
export function allowanceHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the grade-change allowance',
    sections: [
      { heading: 'The choices', terms: [...TRANSITION_CHOICES, STORED_PLANNED_CHOICE].map((choice) => ({ term: choice.title, text: choice.text })) },
      { heading: 'Declared plants', text: "The day's loss is the shortfall the OT system declares; this choice applies to computed periods only." },
      RECORDING,
    ],
  };
}
