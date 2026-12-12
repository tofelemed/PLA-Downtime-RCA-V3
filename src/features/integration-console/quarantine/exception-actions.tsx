import { useId, useReducer, useState } from 'react';
import { useReplayRun, useRequestReplay, useResolveException } from '@/api/v2/queries/ingestion-exceptions';
import type { IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { DANGER_APART } from '../components/band-links';
import { ConsoleRefusal } from '../components/console-refusal';
import { Field } from '../components/field';
import { ReplayRunStatus } from '../jobs/replay-run-status';
import { canReplayAfterDryRun, resolutionReducer, type Resolution } from '../model/exception-flow';

const CLOSED_TEXT: Record<'resolved' | 'irrecoverable', string> = {
  resolved: 'This item is resolved.',
  irrecoverable: 'This item is irrecoverable.',
};

const isAccepted = (value: unknown): value is { jobId: string } => typeof (value as { jobId?: unknown } | null)?.jobId === 'string';

/** Why "Replay and resolve" waits (page 56 ruling 18); null once it may run. */
function replayReason(why: string, dryRunDone: boolean): string | null {
  if (!why) return 'Enter the reason and run a dry-run replay first.';
  return dryRunDone ? null : 'Run a dry-run replay that finds this record first.';
}

/** "Mark irrecoverable", in the danger tone and set apart, with its reason while no reason is typed (ruling 18). */
function IrrecoverableCommand({ why, pending, onConfirm }: { why: string; pending: boolean; onConfirm: () => Promise<void> }) {
  const reasonId = useId();
  const closeWhy = why ? null : 'Enter the reason first.';
  return (
    <>
      <ConfirmDialog
        trigger={
          <Button variant="outline" className={DANGER_APART} disabled={Boolean(closeWhy) || pending} aria-describedby={closeWhy ? reasonId : undefined} data-testid="exception-irrecoverable">
            Mark irrecoverable
          </Button>
        }
        title="Close this item as irrecoverable?"
        description="It leaves the quarantine for good and is never replayed. The reason is kept in the audit trail."
        confirmLabel="Mark irrecoverable"
        destructive
        onConfirm={onConfirm}
      />
      <DisabledReason id={reasonId} reason={closeWhy} />
    </>
  );
}

/** The run of a dry run or a replay, or the closed note. */
function ResolutionProgress({ state }: { state: Resolution }) {
  if (state.step === 'dry-run' || state.step === 'replaying') return <ReplayRunStatus runId={state.runId} />;
  if (state.step === 'closed') return <p role="status" className="text-sm">Closed as irrecoverable.</p>;
  return null;
}

/**
 * Resolution of one open exception (ING05; page 56 rulings 17, 18): fix the mapping first, then a dry-run replay of
 * this record (counts), then the replay that resolves it once it normalises; or close it as irrecoverable with a reason.
 * Each disabled command says why beside it.
 */
export function ExceptionActions({ exception }: { exception: IngestionExceptionDetailView }) {
  const [reason, setReason] = useState('');
  const [state, dispatch] = useReducer(resolutionReducer, { step: 'idle' });
  const request = useRequestReplay();
  const resolve = useResolveException();
  const dryRun = useReplayRun(state.step === 'dry-run' ? state.runId : null);
  const why = reason.trim();
  const replayId = useId();
  const runDry = async () => {
    const body = { reason: why || 'dry run before resolving', exceptionIds: [exception.id], dryRun: true };
    const accepted = await request.submit({ connectionId: exception.connectionId, body }).catch(() => null);
    if (accepted) dispatch({ type: 'dry-run-started', runId: accepted.jobId });
  };
  const close = async (action: 'replay' | 'irrecoverable') => {
    const outcome = await resolve.submit({ id: exception.id, action, reason: why }).catch(() => null);
    if (!outcome) return;
    dispatch(isAccepted(outcome) ? { type: 'replay-started', runId: outcome.jobId } : { type: 'closed' });
  };
  if (exception.state !== 'open') return <p className="text-sm text-muted-foreground">{CLOSED_TEXT[exception.state]}</p>;
  const replayWhy = replayReason(why, canReplayAfterDryRun(dryRun.data));
  return (
    <div className="space-y-3" data-testid="exception-actions" data-step={state.step}>
      <Field id="resolve-reason" label="Reason" required hint="Kept in the audit trail.">
        <Input id="resolve-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} />
      </Field>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button variant="outline" onClick={() => void runDry()} disabled={request.isPending} data-testid="exception-dry-run">
          Dry-run replay
        </Button>
        <Button onClick={() => void close('replay')} disabled={Boolean(replayWhy) || resolve.isPending} aria-describedby={replayWhy ? replayId : undefined} data-testid="exception-replay">
          Replay and resolve
        </Button>
        <DisabledReason id={replayId} reason={replayWhy} />
        <IrrecoverableCommand why={why} pending={resolve.isPending} onConfirm={() => close('irrecoverable')} />
      </div>
      <ConsoleRefusal error={request.error ?? resolve.error} />
      <ResolutionProgress state={state} />
    </div>
  );
}
