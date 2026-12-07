import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Connection';

const one = (heading: string, text: string, title?: string): CardHelpContent => ({ eyebrow: EYEBROW, title, sections: [{ heading, text }] });

/** "About sample validation" (page 56 ruling 9): today's ⓘ. */
export const SAMPLE_HELP = one(
  'What it checks',
  'Paste a real gateway message, its topic and its receive time. This checks it against contract 1.0 as the saved connection reads it: message type, event id prefix, time and identity; it writes no samples or events. Sample decoding does not prove live delivery, code aliases, unit-state rules, source priority or period accounting.',
  'About sample validation',
);

/** "About setup readiness": today's tab ⓘ, on the first card of the unit. */
export const UNIT_SIGNALS_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About setup readiness',
  sections: [
    { heading: 'Separate checks', text: 'Broker connectivity, sample decoding, state coverage and accounting readiness are separate checks. No configuration is approved automatically here.' },
    { heading: 'Signals of this unit', text: 'The signals of this connection that are current for the chosen unit, with their source keys.' },
  ],
};

/** The approved output source: today's ⓘ. */
export const APPROVED_SOURCE_HELP = one(
  'When MQTT output counts',
  "MQTT output is counted only when the approved priority permits it and the selected signal has usable samples. Defining a signal or ticking “Authoritative source for this unit's output” does not approve MQTT as the output source.",
);

export const COVERAGE_HELP = one('What it shows', 'Where stored machine-state samples of the unit start and end in the period, and how long the state is unknown. Unit state sets the rules and the heartbeat.');

export const DERIVED_STOPS_HELP = one('What it shows', 'The stops and slowdowns Traverse Forge would derive from the stored state samples of the period. Nothing is written.');

/** "About the remaining setup": today's ⓘ. */
export const REMAINING_SETUP_HELP = one(
  'Next steps',
  'Use Signals → Preview to inspect actual stored output samples, quality and coverage. In the plan period, recalculate and review the ledgers, coding gate and valuation before submitting or approving.',
  'About the remaining setup',
);
