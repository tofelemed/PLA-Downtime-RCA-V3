import { useRcaActions, useRcaAnalyses } from '@/api/v2/queries/rca-cases';
import type { RcaCaseView } from '@/api/v2/types/rca';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { progressSteps } from '../../model/case-progress';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { CaseColumns } from '../components/case-columns';
import { useScrollToWorkflow } from '../workflow/workflow-anchor';
import { WorkflowPanel } from '../workflow/workflow-panel';
import { CaseStepper } from './case-stepper';
import { DefinitionSummary } from './definition-summary';
import { PROGRESS_HELP } from './progress-help';
import { TeamSummary } from './team-summary';

function Progress({ rca }: { rca: RcaCaseView }) {
  const analyses = useRcaAnalyses(rca.id);
  const actions = useRcaActions(rca.id);
  const { shortDay } = useRcaFormat();
  const hasRecord = Object.values(analyses.data ?? {}).some((record) => record !== null);
  const approvedAt = rca.closureApprovedAt ?? rca.actualCloseDate;
  const steps = progressSteps(rca, hasRecord, actions.isError ? 'error' : actions.data, approvedAt ? shortDay(approvedAt) : undefined);
  return <CaseStepper status={rca.status} steps={steps} />;
}

/**
 * Overview of a case: progress and the saved definition (main), workflow and team (side column from 1280 px). The
 * re-evaluate notice sits in the shell's notes slot under the case strip (page 19 ruling 7). Progress is marked as a
 * guide (Ask 6 A): its step rules are in its help, the gate is the Workflow card.
 */
export function OverviewPage() {
  const { rca } = useCaseWorkspace();
  useScrollToWorkflow();
  return (
    <div className="space-y-4">
      <CaseColumns
        testId="overview-layout"
        main={
          <>
            <CaseCard title="Progress" status={<StatusBadge tone="neutral">Guide</StatusBadge>} help={PROGRESS_HELP}>
              <Progress rca={rca} />
            </CaseCard>
            <DefinitionSummary />
          </>
        }
        side={
          <>
            <WorkflowPanel />
            <TeamSummary />
          </>
        }
      />
    </div>
  );
}
