import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** Why the team cannot change once the investigation was accepted (the Team card's lock rule). */
export const TEAM_LOCKED_INFO = 'The accepted investigation team is fixed until the investigation is reopened, so the closure approver is judged against a known team.';

/**
 * The Team card's help (page 19 ruling 17): who is on the team, and the lock rule, on Overview and on the definition
 * sub-page where the team is edited.
 */
export function teamHelp(where: 'overview' | 'editor'): CardHelpContent {
  const shows = where === 'overview' ? 'Team lead and members of the investigation.' : 'Team lead and members, picked from the plant’s active users.';
  return { title: 'About the team', sections: [{ heading: 'What it shows', text: shows }, { heading: 'Locked team', text: TEAM_LOCKED_INFO }] };
}
