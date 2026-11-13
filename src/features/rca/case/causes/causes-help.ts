import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** Why causes cannot be changed from Closure review on (the server answers 422 CAUSES_LOCKED). */
export const CAUSES_LOCKED_REASON = 'Causes are locked once closure is requested; they can be changed again if the closure is sent back.';

/** The Causes help (page 19 ruling 31): kinds, codes, the two root-cause places, the lock, and what is not verified. */
export const CAUSES_HELP: CardHelpContent = {
  title: 'About causes',
  sections: [
    { heading: 'What it shows', text: 'Root, direct and contributing causes, each with a code from the cause library when one fits.' },
    { heading: 'Locked', text: CAUSES_LOCKED_REASON },
    { heading: 'Cause codes', text: 'Only active codes of the cause library can be assigned. A code retired since stays on its causes with a "Retired" badge.' },
    { heading: 'Two root-cause places', text: "The definition's root cause (a narrative) and the typed root causes here. The methods keep their own conclusions." },
    { heading: 'Not verified', text: 'A typed cause has no verification state; its supporting evidence is listed with it, or "No supporting evidence linked".' },
  ],
};
