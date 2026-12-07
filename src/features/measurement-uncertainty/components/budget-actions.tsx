import { useId } from 'react';
import { usePolicyCurrent } from '@/api/v2/queries/plant-policies';
import { useAdoptBudgetAsTolerance, useDecideUncertaintyBudget } from '@/api/v2/queries/uncertainty-budgets';
import type { UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { approvalAccess, SEPARATION_OF_DUTIES_HINT } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ReasonConfirm } from '@/features/plan-dashboard/workflow/reason-confirm';
import { ApproveButton } from '@/features/ux-kit/approve-button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { SENT_FOR_APPROVAL } from '@/features/plant-policies/sent-for-approval';
import { ActionIcon } from '@/lib/icons';
import { AdoptConfirm } from './adopt-confirm';

const ADOPT_OWN = 'You wrote this budget: someone else adopts it as the tolerance.';
const ADOPT_OVERDUE = 'The review date has passed: review the budget before using it as the tolerance.';
const ADOPTED = "This budget is already the unit's tolerance.";
const ADOPTION_PENDING = 'Its adoption is waiting for a second person to approve it.';

interface StepProps {
  budget: UncertaintyBudgetView;
  busy: boolean;
}

/** Approve and Reject… share one access rule: hidden when the role cannot decide; disabled with the reason for the author. */
function DecisionSteps({ budget, busy, decide }: StepProps & { decide: ReturnType<typeof useDecideUncertaintyBudget> }) {
  const reasonId = useId();
  const userId = useCurrentUserId();
  const { canApproveUncertaintyBudgets, isSuperAdmin } = useCapabilities();
  const access = approvalAccess(canApproveUncertaintyBudgets, budget.authorId, userId, isSuperAdmin);
  if (budget.state !== 'proposed' || access === 'hidden') return null;
  const own = access === 'own';
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <ApproveButton access={access} reasonId={own ? reasonId : undefined} size="sm" variant="outline" disabled={busy} data-testid="budget-approve" onClick={() => void decide.submit({ id: budget.id, decision: 'approve' }).catch(() => undefined)}>
          <ActionIcon.approve aria-hidden="true" className="h-4 w-4" />
          Approve
        </ApproveButton>
        <ReasonConfirm trigger="Reject…" triggerTestId="budget-reject" disabled={busy || own} title="Reject this budget?" description="The author sees your reason; the budget in force stays as it is." confirmLabel="Reject budget" destructive onConfirm={(reason) => decide.submit({ id: budget.id, decision: 'reject', reason })} />
      </div>
      <DisabledReason id={reasonId} reason={own ? SEPARATION_OF_DUTIES_HINT : null} />
    </div>
  );
}

interface AdoptionProps extends StepProps {
  adopt: ReturnType<typeof useAdoptBudgetAsTolerance>;
  /** the unit's tolerance in force names this budget (UI review 38.3) */
  adopted: boolean;
}

/** Whether a tolerance draft of the budget's unit adopting this budget waits for approval (C02, ledger 6.2). */
function useAdoptionPending(budget: UncertaintyBudgetView): boolean {
  const current = usePolicyCurrent('reconciliation_tolerance', budget.unitId);
  return (current.data?.drafts ?? []).some((draft) => draft.body.uncertaintyBudgetId === budget.id);
}

/** Why the budget cannot be adopted now, in the order a reader resolves it; null when it can. */
function adoptionBlock(state: { adopted: boolean; pending: boolean; own: boolean; overdue: boolean }): string | null {
  if (state.adopted) return ADOPTED;
  if (state.pending) return ADOPTION_PENDING;
  if (state.own) return ADOPT_OWN;
  return state.overdue ? ADOPT_OVERDUE : null;
}

/**
 * "Use as tolerance…" on a budget in force for adopters; disabled with its reason when it already is the tolerance
 * (38.3), while its adoption waits for approval, for the author, or after the review date.
 */
function AdoptionStep({ budget, busy, adopt, adopted }: AdoptionProps) {
  const reasonId = useId();
  const userId = useCurrentUserId();
  const { canAdoptTolerance, isSuperAdmin } = useCapabilities();
  const pending = useAdoptionPending(budget);
  const access = approvalAccess(canAdoptTolerance, budget.authorId, userId, isSuperAdmin);
  if (!budget.inForce || access === 'hidden') return null;
  const why = adoptionBlock({ adopted, pending, own: access === 'own', overdue: budget.reviewOverdue });
  return (
    <div className="space-y-1">
      <AdoptConfirm budget={budget} adopt={adopt} disabled={busy || why !== null} describedBy={why ? reasonId : undefined} />
      <DisabledReason id={reasonId} reason={why} />
    </div>
  );
}

/**
 * A budget's steps (page 38 ruling 12): approve / reject by the metrology approver (never the author) and the explicit
 * adoption of a budget in force as the unit's absolute tolerance. Every step is outline (one primary per card, ruling 13).
 */
export function BudgetActions({ budget, adopted }: { budget: UncertaintyBudgetView; adopted: boolean }) {
  const decide = useDecideUncertaintyBudget();
  const adopt = useAdoptBudgetAsTolerance();
  const busy = decide.isPending || adopt.isPending;
  return (
    <div className="space-y-2">
      <DecisionSteps budget={budget} busy={busy} decide={decide} />
      <AdoptionStep budget={budget} busy={busy} adopt={adopt} adopted={adopted} />
      {decide.error !== null && <FriendlyErrorAlert error={decide.error} title="The decision was not saved" />}
      {adopt.error !== null && <FriendlyErrorAlert error={adopt.error} title="The tolerance was not changed" />}
      {adopt.data && (
        <p role="status" className="text-xs text-muted-foreground" data-testid="budget-adopted">
          Tolerance version {adopt.data.version}: {SENT_FOR_APPROVAL}.
        </p>
      )}
    </div>
  );
}
