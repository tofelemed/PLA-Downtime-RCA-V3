import { Link, useLocation } from 'react-router-dom';
import { useRcaReadiness } from '@/api/v2/queries/rca-cases';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { Button } from '@/features/ux-kit/controls/button';
import { labelOf, useUserNames } from '@/features/ux-kit/labels';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { CaseFact, CaseFacts } from '../components/case-facts';

/**
 * Owner P03 D12: the server flags a written root cause that no evidence supports (advice, or a blocker from Significant
 * up). Any readiness issue on the root cause other than "missing" is that flag; the browser does not judge it.
 */
export function rootCauseUnsupported(readiness: RcaCaseReadinessView | undefined): boolean {
  if (!readiness) return false;
  const issues = [...readiness.investigation.blockers, ...readiness.investigation.advice, ...readiness.closure.blockers];
  return issues.some((issue) => issue.field === 'rootCause' && issue.code !== 'ROOT_CAUSE_MISSING');
}

function RootCause({ text }: { text: string }) {
  const { rca } = useCaseWorkspace();
  const readiness = useRcaReadiness(rca.id);
  return (
    <>
      {text}
      {rootCauseUnsupported(readiness.data) && (
        <StatusBadge tone="neutral" className="ms-2" data-testid="root-cause-unsupported">
          Not supported by evidence
        </StatusBadge>
      )}
    </>
  );
}

/**
 * The Overview's "Problem" card (owner P03 §10 item 14): the definition and the team as one facts card — statement, class,
 * root cause (stated here once; typed causes are on Analysis), charter, lead and members. "Edit problem" for writers.
 */
export function ProblemCard() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const { search } = useLocation();
  const users = useUserNames();
  const actions = readOnly ? null : (
    <Button asChild variant="secondary">
      <Link to={`${basePath}/definition${search}`} data-testid="edit-definition">
        Edit problem
      </Link>
    </Button>
  );
  return (
    <CaseCard title="Problem" actions={actions} testId="problem-card">
      <CaseFacts testId="definition-summary">
        <CaseFact label="Problem statement">{rca.description}</CaseFact>
        <CaseFact label="Consequence class">{rca.consequenceClass ? labelOf(RCA_CONSEQUENCE_LABELS, rca.consequenceClass) : null}</CaseFact>
        <CaseFact label="Root cause">{rca.rootCause ? <RootCause text={rca.rootCause} /> : null}</CaseFact>
        <CaseFact label="Team charter">{rca.teamCharter}</CaseFact>
        <CaseFact label="Team lead" testId="team-lead">{rca.teamLeadId ? users.nameOf(rca.teamLeadId) : 'No team lead'}</CaseFact>
        <CaseFact label="Team members" testId="team-members">{rca.teamMemberIds.length ? rca.teamMemberIds.map(users.nameOf).join(', ') : 'None'}</CaseFact>
      </CaseFacts>
    </CaseCard>
  );
}
