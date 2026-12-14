import { useId } from 'react';
import type { IngestionExceptionDetailView } from '@/api/v2/types/integrations';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { ConsoleRefusal } from '../components/console-refusal';
import { Field } from '../components/field';
import { ReplayRunStatus } from '../jobs/replay-run-status';
import type { Resolution } from '../model/exception-flow';
import { useExceptionResolution, type ExceptionResolution } from './use-exception-resolution';

/** "Dismiss" (closes the item as irrecoverable), grey, its reason on hover while no reason is typed (ruling 18). */
function DismissCommand({ resolution }: { resolution: ExceptionResolution }) {
  const reasonId = useId();
  const { closeWhy, resolvePending } = resolution;
  return (
    <>
      <ConfirmDialog
        trigger={
          <Button size="sm" variant="secondary" disabled={Boolean(closeWhy) || resolvePending} aria-describedby={closeWhy ? reasonId : undefined} data-testid="exception-irrecoverable">
            Dismiss
          </Button>
        }
        title="Dismiss this message?"
        description="It leaves Rejected messages for good and is never tried again. The reason is kept in the audit trail."
        confirmLabel="Dismiss"
        destructive
        onConfirm={() => resolution.close('irrecoverable')}
      />
      <DisabledReason id={reasonId} reason={closeWhy} />
    </>
  );
}

/** Dry run, Try again (its reason on hover until a dry run found the message) and Dismiss, at the right end of the card head. */
function ResolveCommands({ resolution }: { resolution: ExceptionResolution }) {
  const replayId = useId();
  const { replayWhy } = resolution;
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => void resolution.runDry()} disabled={resolution.dryRunPending} data-testid="exception-dry-run">
        Dry run
      </Button>
      <Button size="sm" onClick={() => void resolution.close('replay')} disabled={Boolean(replayWhy) || resolution.resolvePending} aria-describedby={replayWhy ? replayId : undefined} data-testid="exception-replay">
        Try again
      </Button>
      <DisabledReason id={replayId} reason={replayWhy} />
      <DismissCommand resolution={resolution} />
    </>
  );
}

/** The run of a dry run or a replay, or the closed note. */
function ResolutionProgress({ state }: { state: Resolution }) {
  if (state.step === 'dry-run' || state.step === 'replaying') return <ReplayRunStatus runId={state.runId} />;
  if (state.step === 'closed') return <p role="status" className="text-[13px]">Dismissed.</p>;
  return null;
}

/**
 * The "Resolve" card of an open message (owner 14 Dec 2026): Dry run, Try again and Dismiss at the right end of its
 * head, the audited reason and the run's progress in its body. The same calls as before (ING05; page 56 rulings 17, 18).
 */
export function ExceptionActions({ exception }: { exception: IngestionExceptionDetailView }) {
  const resolution = useExceptionResolution(exception);
  return (
    <Section framed title="Resolve" actions={<ResolveCommands resolution={resolution} />} attributes={{ 'data-testid': 'exception-actions', 'data-step': resolution.state.step }}>
      <Field id="resolve-reason" label="Reason" required>
        <Input id="resolve-reason" className="w-full max-w-xl" title="Kept in the audit trail." value={resolution.reason} onChange={(event) => resolution.setReason(event.target.value)} maxLength={1000} />
      </Field>
      <ConsoleRefusal error={resolution.error} />
      <ResolutionProgress state={resolution.state} />
    </Section>
  );
}
