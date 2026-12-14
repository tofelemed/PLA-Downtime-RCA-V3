import { useReducer, useState } from 'react';
import { useReplayRun, useRequestReplay, useResolveException } from '@/api/v2/queries/ingestion-exceptions';
import type { IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { canReplayAfterDryRun, resolutionReducer, type Resolution } from '../model/exception-flow';

const isAccepted = (value: unknown): value is { jobId: string } => typeof (value as { jobId?: unknown } | null)?.jobId === 'string';

/** Why "Try again" waits (page 56 ruling 18); null once it may run. */
function replayReason(why: string, dryRunDone: boolean): string | null {
  if (!why) return 'Enter the reason and run a dry run first.';
  return dryRunDone ? null : 'Run a dry run that finds this message first.';
}

export interface ExceptionResolution {
  reason: string;
  setReason: (reason: string) => void;
  state: Resolution;
  /** why Try again is closed, or null */
  replayWhy: string | null;
  /** why Dismiss is closed, or null */
  closeWhy: string | null;
  dryRunPending: boolean;
  resolvePending: boolean;
  error: unknown;
  runDry: () => Promise<void>;
  close: (action: 'replay' | 'irrecoverable') => Promise<void>;
}

/**
 * Resolution of one open message (ING05; page 56 rulings 17, 18), unchanged: a dry-run replay of this record (counts),
 * then the replay that resolves it once it normalises; or close it as irrecoverable with a reason.
 */
export function useExceptionResolution(exception: IngestionExceptionDetailView): ExceptionResolution {
  const [reason, setReason] = useState('');
  const [state, dispatch] = useReducer(resolutionReducer, { step: 'idle' });
  const request = useRequestReplay();
  const resolve = useResolveException();
  const dryRun = useReplayRun(state.step === 'dry-run' ? state.runId : null);
  const why = reason.trim();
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
  return {
    reason,
    setReason,
    state,
    replayWhy: replayReason(why, canReplayAfterDryRun(dryRun.data)),
    closeWhy: why ? null : 'Enter the reason first.',
    dryRunPending: request.isPending,
    resolvePending: resolve.isPending,
    error: request.error ?? resolve.error,
    runDry,
    close,
  };
}
