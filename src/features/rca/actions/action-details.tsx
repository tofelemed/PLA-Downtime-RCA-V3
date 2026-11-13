import type { ReactNode } from 'react';
import type { RcaActionView } from '@/api/v2/types/rca';
import { ActionBaseline } from './action-baseline';
import { ActionCompletion } from './action-completion';
import { ActionRealized } from './action-realized';
import { ActionVerdict } from './action-verdict';
import { useActionAccess } from './use-action-access';

/** A titled part of the disclosure, set off from the part above it by a rule (no frame of its own). */
function DetailPart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 border-t pt-3 first:border-t-0 first:pt-0">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

/**
 * "Evidence & effectiveness" of one action (page 19 ruling 36): a closed disclosure whose content reads in titled parts —
 * Completion · Baseline · Verdict · Realized — with every fact and control kept. Verdict and Realized appear once the
 * server has evaluated the action.
 */
export function ActionDetails({ action }: { action: RcaActionView }) {
  const access = useActionAccess(action);
  const realized = action.postAction?.realized;
  return (
    <details className="rounded-md border" data-testid="action-details">
      <summary className="cursor-pointer px-3 py-2 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Evidence & effectiveness</summary>
      <div className="space-y-3 border-t p-3">
        <DetailPart title="Completion">
          <ActionCompletion key={action.rowVersion} action={action} access={access} />
        </DetailPart>
        <DetailPart title="Baseline">
          <ActionBaseline action={action} />
        </DetailPart>
        {action.verdict && (
          <DetailPart title="Verdict">
            <ActionVerdict action={action} />
          </DetailPart>
        )}
        {realized && (
          <DetailPart title="Realized">
            <ActionRealized realized={realized} />
          </DetailPart>
        )}
      </div>
    </details>
  );
}
