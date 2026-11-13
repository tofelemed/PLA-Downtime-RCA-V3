import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** The team charter's field hint (page 19 ruling 9: was an ⓘ beside the label). */
export const CHARTER_HINT = 'Mission, scope and goals of the investigation, e.g. why pump P-101 keeps tripping and what will stop it.';

/** The root cause's field hint (page 19 ruling 9). */
export const ROOT_CAUSE_HINT = "A person's finding; automation never sets it. The 5-Why tool can fill it in.";

const STATUS_ELSEWHERE = 'Status changes stay in the investigation workflow on Overview.';

const PARTS: readonly HelpSection[] = [
  {
    heading: 'Consequence class',
    text:
      'Sets what accepting the investigation needs: minor and significant one of 5-Why, fishbone, logic tree or fault tree (significant also a team charter); ' +
      'major a logic tree or fault tree, a charter and a coded root cause; critical a logic tree plus an FMEA or a fault tree, a charter and a coded root cause.',
  },
  { heading: 'Root cause', text: `${ROOT_CAUSE_HINT} The coded root causes on Analysis are what the closure checks on investigations opened since the coded rule.` },
  { heading: 'Team charter', text: CHARTER_HINT },
];

/**
 * The help of the definition (page 19 rulings 8, 12 and 16): the Overview card shows the saved facts, the definition
 * sub-page edits them; both explain the consequence class, the root cause and the charter.
 */
export function definitionHelp(where: 'overview' | 'editor'): CardHelpContent {
  const shows =
    where === 'overview'
      ? `Saved investigation facts; changes are made in the definition editor. ${STATUS_ELSEWHERE}`
      : `Title, consequence class, priority, target close date, unit, problem statement, team charter and root cause of the investigation. ${STATUS_ELSEWHERE}`;
  return { title: 'About the definition', sections: [{ heading: 'What it shows', text: shows }, ...PARTS] };
}
