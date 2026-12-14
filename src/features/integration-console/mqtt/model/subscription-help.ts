import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * The Connection test's "?" (owner 14 Dec 2026: "?" only for a hard rule, trimmed to it): what the test touches. The
 * Subscription card's glossary went; its rules are on the hover of its values.
 */
export const CONNECTION_TEST_HELP: CardHelpContent = {
  eyebrow: 'Connection',
  sections: [
    {
      heading: 'Connect only',
      text: 'A throwaway client id connects and disconnects: nothing is subscribed or stored, and the running subscription is not disturbed.',
    },
  ],
};
