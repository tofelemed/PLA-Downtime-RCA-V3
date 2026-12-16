import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** Why the team cannot change once the investigation was accepted (the Team card's lock rule). */
export const TEAM_LOCKED_INFO = 'The accepted investigation team is fixed until the investigation is reopened, so the closure approver is judged against a known team.';

/** The Team card's "?" (owner 16 Dec 2026: rules only): the lock rule, on Overview and on the definition sub-page. */
export function teamHelp(): CardHelpContent {
  return { title: 'Team rule', sections: [{ heading: 'Locked team', text: 'Fixed from acceptance until the investigation is reopened, so the closure approver is judged against a known team.' }] };
}
