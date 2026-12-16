import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** The team charter's field hint (page 19 ruling 9: was an ⓘ beside the label). */
export const CHARTER_HINT = 'Mission, scope and goals of the investigation, e.g. why pump P-101 keeps tripping and what will stop it.';

/** The root cause's field hint (page 19 ruling 9). */
export const ROOT_CAUSE_HINT = "A person's finding; automation never sets it. The 5-Why tool can fill it in.";

const PARTS: readonly HelpSection[] = [
  {
    heading: 'Consequence class → what accepting needs',
    lines: [
      'Minor, significant: one of 5-Why, fishbone, logic tree or fault tree (significant also a team charter).',
      'Major: a logic tree or fault tree, a charter and a coded root cause.',
      'Critical: a logic tree plus an FMEA or a fault tree, a charter and a coded root cause.',
    ],
  },
  { heading: 'Root cause', text: 'Closure checks the coded root causes on Analysis (investigations opened since the coded rule).' },
];

/**
 * The "?" of the definition (owner 16 Dec 2026: rules only, a few short lines): what the consequence class makes
 * accepting need and which root cause the closure checks.
 */
export function definitionHelp(): CardHelpContent {
  return { title: 'Definition rules', sections: PARTS };
}
