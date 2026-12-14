import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { CASE_STAGES, stageIndexOf, stageStateOf, type StageState } from '../../model/case-stages';
import { statusLabel } from '../../model/rca-labels';

const STATE_TEXT: Readonly<Record<StageState, string>> = { done: 'done', current: 'current stage', upcoming: 'to come' };

const LABEL_CLASS: Readonly<Record<StageState, string>> = {
  done: 'text-foreground',
  current: 'rounded-md bg-surface-selected px-1.5 font-semibold text-action-primary',
  upcoming: 'text-muted-foreground',
};

/**
 * The workflow stages Draft → … → Closed as one line (owner P03 D7: the stage line of Next step, kept from the Progress
 * card): done stages with a check, the current one marked (`aria-current="step"`), the rest muted. It reads the status.
 */
export function StageLine({ status }: { status: string | null }) {
  const current = stageIndexOf(status);
  return (
    <nav aria-label="Investigation stages">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs" data-testid="case-stages">
        {CASE_STAGES.map((stage, index) => {
          const state = stageStateOf(index, current);
          return (
            <li key={stage} aria-current={state === 'current' ? 'step' : undefined} data-state={state} className="inline-flex items-center gap-1">
              {index > 0 && <span aria-hidden="true" className="text-muted-foreground">›</span>}
              <span className={cn('inline-flex items-center gap-0.5 whitespace-nowrap', LABEL_CLASS[state])}>
                {state === 'done' && <StatusIcon.selected aria-hidden="true" className="h-3 w-3 text-status-success-fg" />}
                {statusLabel(stage)}
                <span className="sr-only"> ({STATE_TEXT[state]})</span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
