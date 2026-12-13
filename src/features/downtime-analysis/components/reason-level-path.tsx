import { Button } from '@/features/ux-kit/controls/button';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { drillCrumbs } from '../model/reason-drill';

export interface ReasonLevelPathProps {
  /** reason ids from the root; empty at level 1 */
  path: readonly string[];
  onChange: (path: string[]) => void;
}

/**
 * The reason level the ranking shows (page 15 ruling 6), a field of the page's one filter row (owner 13 Dec 2026): earlier
 * levels are links back, the current level is plain text marked as the current location — at level 1 "All reasons".
 */
export function ReasonLevelPath({ path, onChange }: ReasonLevelPathProps) {
  const env = useEventHubEnv();
  const crumbs = [{ id: '', label: 'All reasons' }, ...drillCrumbs(path, env.allReasonCodes)];
  return (
    <nav aria-label="Reason level" className="flex h-8 min-w-0 flex-wrap items-center gap-1 text-[13px]" data-testid="pareto-breadcrumb">
      {crumbs.map((crumb, index) => (
        <span key={crumb.id || 'all'} className="flex items-center gap-1">
          {index > 0 && <span aria-hidden="true" className="text-muted-foreground">›</span>}
          {index === crumbs.length - 1 ? (
            <span aria-current="location">{crumb.label}</span>
          ) : (
            <Button variant="link" size="sm" className="h-auto p-0 text-[13px]" onClick={() => onChange(path.slice(0, index))}>
              {crumb.label}
            </Button>
          )}
        </span>
      ))}
    </nav>
  );
}
