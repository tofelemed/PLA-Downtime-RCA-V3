import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { StatusIcon } from '@/lib/icons';

export interface StepOutcome {
  kind: 'success' | 'error';
  title: string;
  /** one line: what was saved, or the server's reason */
  detail?: ReactNode;
  /** next steps, e.g. "Open event" (primary) and "New event" (secondary) */
  actions?: ReactNode;
}

/** The end of a step-wise form: saved, with where to go next, or refused, with the reason and the way back. */
export function StepResult({ outcome }: { outcome: StepOutcome }) {
  const Icon = outcome.kind === 'success' ? StatusIcon.success : StatusIcon.error;
  return (
    <div role={outcome.kind === 'success' ? 'status' : 'alert'} className="flex flex-col items-start gap-3 py-2" data-testid={`step-result-${outcome.kind}`}>
      <div className="flex items-center gap-2">
        <Icon aria-hidden="true" className={cn('h-5 w-5', outcome.kind === 'success' ? 'text-success' : 'text-danger')} />
        <h2 className="text-base font-semibold">{outcome.title}</h2>
      </div>
      {outcome.detail && <div className="text-sm text-muted-foreground">{outcome.detail}</div>}
      {outcome.actions && <div className="flex flex-wrap gap-2">{outcome.actions}</div>}
    </div>
  );
}
