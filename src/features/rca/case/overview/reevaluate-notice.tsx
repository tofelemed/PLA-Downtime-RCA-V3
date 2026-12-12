import { useReevaluateRecommendations } from '@/api/v2/queries/rca-reevaluations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { WarningNote } from '@/features/ux-kit/report-look';
import { RecommendationBadges } from '../../components/recommendation-badges';
import { useCaseWorkspace } from '../case-context';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

/**
 * D-T3 on the case: the open "re-evaluate" recommendation of a closed investigation whose failure mode
 * recurs above its frozen baseline since the closure. Nothing reopens automatically: the Workflow card
 * offers "Reopen" to an independent manager approver, and RCA writers may dismiss it with a reason.
 * Page 19 ruling 7: a warning note under the case strip, on Overview only, words, Dismiss and link kept.
 */
export function ReevaluateNotice() {
  const { rca } = useCaseWorkspace();
  const { canWriteRca } = useCapabilities();
  const recommendations = useReevaluateRecommendations(rca.id, rca.status === 'Closed');
  const items = recommendations.data ?? [];
  if (rca.status !== 'Closed' || items.length === 0) return null;
  return (
    <WarningNote as="div" lead="The failure mode recurs above its baseline since this investigation was closed." testId="reevaluate-notice">
      <RecommendationBadges items={items} canDismiss={canWriteRca} linkToCase={false} />
      <p>
        The investigation is not reopened automatically.{' '}
        <a href="#rca-workflow" className={cn(LINK_CLASS, 'font-medium')} data-testid="reevaluate-reopen-link">
          Reopen it in the workflow
        </a>{' '}
        (an independent manager approver, with a reason), or dismiss the recommendation with a reason.
      </p>
    </WarningNote>
  );
}
