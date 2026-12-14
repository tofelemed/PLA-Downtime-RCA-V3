import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The activation rule (two-person): a draft applies only once a second person activates it. */
export const RULES_INFO = 'A rule is saved as a draft and applies only after a second person activates it. Every change is kept as a version.';

/** The simulation's caveat, the "!" of its result card. */
export const SIMULATION_INFO = 'The simulation was recorded. It shows the rule on its own: on new events, user choices and reason-code defaults still come first.';

/** The rule definition card's "?" (owner 14 Dec 2026: hard rules only): how a rule takes effect and where it sits. */
export function ruleDefinitionHelp(): CardHelpContent {
  return {
    title: 'How a rule takes effect',
    sections: [
      {
        heading: 'Activation',
        text: `${RULES_INFO} Manager approvers activate, restore and retire; the draft's author cannot activate it.`,
      },
      {
        heading: 'Order on a new event',
        text: "A stated value wins, then the reason code's default, then active Coding default rules in priority order (lower first), then the event type's default.",
      },
    ],
  };
}
