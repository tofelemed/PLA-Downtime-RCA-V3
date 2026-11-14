import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Quarantined item';

/** "About this item" (page 56 ruling 9). */
export const WHAT_HAPPENED_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About this item',
  sections: [
    { heading: 'What it shows', text: 'One source record that could not be placed or decoded, what the source sent, and how often. The first line is the usual fix for this problem.' },
  ],
};

/** "About resolving". */
export const RESOLVE_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About resolving',
  sections: [
    {
      heading: 'Order',
      text: 'Fix the cause first (bind the source, add a rule, add the code), run a dry-run replay, then replay and resolve. Marking it irrecoverable closes it for good. Every command keeps its reason in the audit trail.',
    },
  ],
};

/** "About the technical detail". */
export const TECHNICAL_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About the technical detail',
  sections: [
    { heading: 'What it shows', text: 'What was recorded with the item (placement, diagnostics) and the raw message as it arrived, with credential-like keys redacted. Who sees the raw message is decided by their roles.' },
  ],
};
