import { Link } from 'react-router-dom';
import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { ActionStatusBadge } from '../../actions/action-status-badge';
import { actionPathOf, newActionForRecommendationOf } from '../../model/action-anchor';

export interface RecommendationActionsProps {
  recommendation: RcaRecommendationItem;
  basePath: string;
  readOnly: boolean;
}

const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

/**
 * Item 5: the actions implementing a recommendation (title and status badge, each opening the action's record page, P03
 * D9) and "Create action for this recommendation", which opens Add action with it chosen.
 */
export function RecommendationActions({ recommendation, basePath, readOnly }: RecommendationActionsProps) {
  const actions = recommendation.actions ?? [];
  return (
    <div className="flex flex-col items-start gap-1" data-testid="recommendation-actions">
      {actions.length === 0 && <span className="text-muted-foreground">No action yet</span>}
      {actions.map((action) => (
        <Link key={action.id} to={actionPathOf(basePath, action.id)} className="inline-flex flex-wrap items-center gap-1 hover:underline" onClick={stop} onKeyDown={stop}>
          <span>{action.title}</span>
          <ActionStatusBadge status={action.status} />
        </Link>
      ))}
      {!readOnly && (
        <Button asChild variant="ghost" className="h-auto px-0 py-0.5">
          <Link
            to={newActionForRecommendationOf(basePath, recommendation.id)}
            onClick={stop}
            onKeyDown={stop}
            aria-label={`Create action for recommendation ${recommendation.title}`}
            data-testid="create-action-for-recommendation"
          >
            Create action for this recommendation
          </Link>
        </Button>
      )}
    </div>
  );
}
