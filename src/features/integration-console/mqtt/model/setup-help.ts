import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Connection';

const one = (heading: string, text: string, title?: string): CardHelpContent => ({ eyebrow: EYEBROW, title, sections: [{ heading, text }] });

/** "About sample validation" (page 56 ruling 9): today's ⓘ. */
export const SAMPLE_HELP = one(
  'What it checks',
  'Paste a real gateway message, its topic and its receive time. This checks it against contract 1.0 as the saved connection reads it: message type, event id prefix, time and identity; it writes no samples or events. Sample decoding does not prove live delivery, code aliases or period accounting.',
  'About sample validation',
);

export const DERIVED_STOPS_HELP = one('What it shows', 'The stops and slowdowns Traverse Forge would derive from the stored state samples of the period. Nothing is written.');

/** "About the remaining setup": today's ⓘ. */
export const REMAINING_SETUP_HELP = one(
  'Next steps',
  'In the plan period, recalculate and review the ledgers, coding gate and valuation before submitting or approving.',
  'About the remaining setup',
);
