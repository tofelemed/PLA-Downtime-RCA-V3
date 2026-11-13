import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { PlanVersionView, PlanView } from '@/api/v2/types/plans';
import { useUserNames } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { StatusIcon } from '@/lib/icons';
import { reviewStateOf } from '../model/plan-version-facts';

export interface PlanReviewNoteProps {
  plan: PlanView;
  version: PlanVersionView;
  timezone: string;
}

/**
 * Where the open version stands in review (page 34 ruling 11), first in the Approval card: "Submitted for approval by
 * Leila · 16 Oct 11:20", the warning alert "Returned by Reza" with the date and reason, or "Draft: not submitted yet.".
 */
export function PlanReviewNote({ plan, version, timezone }: PlanReviewNoteProps) {
  const users = useUserNames();
  const review = plan.review;
  const state = reviewStateOf(plan, version);
  if (state === 'unsubmitted') {
    return (
      <p className="text-sm text-muted-foreground" data-testid="plan-unsubmitted">
        Draft: not submitted yet.
      </p>
    );
  }
  if (state === 'submitted' && review?.submittedAt) {
    return (
      <p className="text-sm" data-testid="plan-submitted" role="status">
        Submitted for approval by {users.nameOf(review.submittedBy)} · <PlantTime iso={review.submittedAt} tz={timezone} short />
      </p>
    );
  }
  if (state !== 'returned' || !review) return null;
  const Icon = StatusIcon.warning;
  return (
    <Alert data-testid="plan-returned">
      <Icon className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>Returned by {users.nameOf(review.returnedBy)}</AlertTitle>
      <AlertDescription>
        {review.returnedAt && (
          <>
            <PlantTime iso={review.returnedAt} tz={timezone} short />:{' '}
          </>
        )}
        {review.returnReason}
      </AlertDescription>
    </Alert>
  );
}
