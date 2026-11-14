import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { SETUP_PHASES, SETUP_STEPS, type SetupPhase } from './setup-steps';

/** The header ⓘ until page 43, with the band named as the unit's place; the counts in the plant's digits. */
const howItWorks = (number: (value: number) => string) =>
  `Set up a production unit, such as an HDPE extruder, in ${number(SETUP_PHASES.length)} phases and ${number(SETUP_STEPS.length)} steps. Each step links to the page where you do it. Choose a unit in the band to open it directly from the links and to run its readiness checks. Opening a page from this guide does not save, approve or certify anything: finish each step on its own page, then review its check.`;

const CHECK_AND_BADGE: HelpSection = {
  heading: 'Check and badge',
  terms: [
    { term: 'Check', text: 'What to verify on that page before the step counts as done.' },
    { term: 'Badge', text: 'The readiness check of the chosen unit for this step: Passed, Missing, Needs attention, Not checked or Optional.' },
    { term: 'Optional', text: 'A step to skip only when its rule is not needed.' },
  ],
};

/** Who publishes the MQTT feed (CLAUDE.md: the data engineering team owns it; Forge only subscribes). */
const MQTT_FEED: HelpSection = {
  heading: 'The MQTT feed',
  text: 'The plant feed is published to the broker by the data engineering team. Traverse Forge subscribes to it and does not publish to the broker.',
};

/**
 * "About the setup steps" (page 43 ruling 9), the steps card's one help: the phase's description, how the guide works,
 * the check and the badge, a step the role cannot open; on Connect the data also who publishes the MQTT feed.
 */
export function stepsHelp(phase: SetupPhase, number: (value: number) => string): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'This phase', text: phase.description },
    { heading: 'How the guide works', text: howItWorks(number) },
    CHECK_AND_BADGE,
    { heading: 'A step you cannot open', text: 'Your role cannot open its page: ask a permitted user to do this step.' },
  ];
  if (phase.id === 'connection') sections.push(MQTT_FEED);
  return { eyebrow: 'Configuration', title: 'About the setup steps', sections };
}
