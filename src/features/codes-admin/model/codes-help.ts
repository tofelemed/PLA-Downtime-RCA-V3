import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** New codes take effect without review: the "!" of the New code dialog. */
export const CREATE_INFO = 'Codes are live as soon as they are created. Every later change is a new version.';

/** Which default a new coding takes, in order (DECISIONS 2026-10-18 item 8). */
export const PRECEDENCE_LINES: readonly string[] = [
  '1. A value someone states on the stop wins.',
  "2. Else the reason code's default: a default mapping in force, else the value set on the code.",
  '3. Else active Coding default rules fill what is still open.',
  "4. Else the event type's default.",
];

/** The Default mappings card's "?" (owner 14 Dec 2026: rules only): which default a new coding takes. */
export function mappingsHelp(): CardHelpContent {
  return {
    title: 'Which default applies',
    sections: [{ heading: 'Order', text: 'The mapping version in force replaces the value set on the code; stored stops keep their classification.', lines: PRECEDENCE_LINES }],
  };
}
