import { Button } from '@/features/ux-kit/controls/button';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { drillCrumbs } from '../model/reason-drill';

export interface ReasonLevelPathProps {
  /** reason ids from the root; empty at level 1 */
  path: readonly string[];
  onChange: (path: string[]) => void;
}

/**
 * The reason level the card shows (page 15 ruling 6), the card's visible top line: earlier levels are links back, the
 * current level is plain text marked as the current location — at level 1 "All reasons" as text, not a disabled button.
 */
export function ReasonLevelPath({ path, onChange }: ReasonLevelPathProps) {
  const env = useEventHubEnv();
  const crumbs = [{ id: '', label: 'All reasons' }, ...drillCrumbs(path, env.allReasonCodes)];
  return (
    <nav aria-label="Reason level" className="flex min-w-0 flex-wrap items-center gap-1 text-sm" data-testid="pareto-breadcrumb">
      {crumbs.map((crumb, index) => (
        <span key={crumb.id || 'all'} className="flex items-center gap-1">
          {index > 0 && <span aria-hidden="true" className="text-muted-foreground">›</span>}
          {index === crumbs.length - 1 ? (
            <span aria-current="location" className="font-semibold">{crumb.label}</span>
          ) : (
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => onChange(path.slice(0, index))}>
              {crumb.label}
            </Button>
          )}
        </span>
      ))}
    </nav>
  );
}
