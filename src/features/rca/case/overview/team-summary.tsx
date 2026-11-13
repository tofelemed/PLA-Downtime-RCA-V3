import { useUserNames } from '@/features/ux-kit/labels';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { CaseFact, CaseFacts } from '../components/case-facts';
import { teamHelp } from './team-help';

/** Team lead and members of the case (names only), in the overview's side column; the lock rule is in its help (ruling 17). */
export function TeamSummary() {
  const { rca } = useCaseWorkspace();
  const users = useUserNames();
  return (
    <CaseCard title="Team" help={teamHelp('overview')}>
      <CaseFacts layout="stacked" testId="team-summary">
        <CaseFact label="Team lead">{rca.teamLeadId ? users.nameOf(rca.teamLeadId) : 'No team lead'}</CaseFact>
        <CaseFact label="Team members">{rca.teamMemberIds.length ? rca.teamMemberIds.map(users.nameOf).join(', ') : 'No team members yet.'}</CaseFact>
      </CaseFacts>
    </CaseCard>
  );
}
