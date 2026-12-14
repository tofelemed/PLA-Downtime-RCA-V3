import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

const EYEBROW = 'Plant flow';

const HOW_A_STOP_TRAVELS: HelpSection = {
  heading: 'How a stop travels',
  lines: [
    'Cover = usable inventory ÷ downstream draw per hour',
    'Example: 100 t at 20 t/h covers 5 h, so a 7 h upstream stop starves the downstream unit for 2 h.',
  ],
  text: 'Only the time beyond the cover starves the downstream unit. It is recorded as an external availability loss of that unit, caused by the upstream stop, and ends when the upstream stop ends.',
};

/** The level rule beside the formula: a recorded level replaces the configured usable inventory. */
const LEVEL_RULE: HelpSection = {
  heading: 'Recorded levels',
  text: 'A level read within 24 h before the stop, minus the lowest operating level, replaces the configured usable inventory.',
};

/** The "?" of the Routes card (owner 14 Dec 2026: "?" only for a formula or a hard rule): the cover formula and its rules. */
export function routesHelp(): CardHelpContent {
  return { eyebrow: EYEBROW, title: 'How a stop travels', sections: [HOW_A_STOP_TRAVELS, LEVEL_RULE] };
}
