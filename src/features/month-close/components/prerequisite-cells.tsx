import { Link } from 'react-router-dom';
import type { GridWorkflowState } from '@/api/v2/types/period-overview';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { StatusIcon } from '@/lib/icons';
import { NO_UNIT_PLAN_TEXT, NoPlanLink } from './no-plan-notice';

/** The cells the month close lists share between their wide and stacked rows (page 37 rulings 16, 18, 22). */
const GRID_STATES: readonly GridWorkflowState[] = ['none', 'draft', 'in_review', 'stale', 'approved'];
const isGridState = (value: string): value is GridWorkflowState => (GRID_STATES as readonly string[]).includes(value);

/** Why a counted declared period cannot be approved, so the close waits for it (owner D31, UI review 37.6). */
export const TARGET_MISSING_TEXT = 'Declared target missing';

/**
 * A period's latest revision as the shared workflow badge (one word per state, page 37 ruling 16), and beside it, for a
 * declared period whose OT target is missing, the blocking reason as a warning badge with its glyph (UI review 37.6).
 */
export function PeriodWorkflow({ workflow, targetMissing = false }: { workflow: string; targetMissing?: boolean }) {
  const state = isGridState(workflow) ? <WorkflowBadge state={workflow} /> : <span>{workflow}</span>;
  if (!targetMissing) return state;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {state}
      <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="pending-target-missing">
        {TARGET_MISSING_TEXT}
      </StatusBadge>
    </span>
  );
}

/** "Open period ↗", or "This unit has no plan to open the period from · Plans ↗" when the server names no plan (37.2). */
export function PeriodLink({ planId, periodId, testId }: { planId?: string | null; periodId: string; testId?: string }) {
  if (!planId) return <NoPlanLink text={NO_UNIT_PLAN_TEXT} />;
  return (
    <Link className="underline underline-offset-2" to={`/plans/${planId}/periods/${periodId}`} data-testid={testId}>
      Open period
      <ExitGlyph />
    </Link>
  );
}

/** "System proposal" (muted) when a change opened it; the correction's reason otherwise (page 37 ruling 18). */
export function ProposalReason({ reason }: { reason: string | null }) {
  return reason ? <span className="[overflow-wrap:anywhere]">{reason}</span> : <span className="text-muted-foreground">System proposal</span>;
}
