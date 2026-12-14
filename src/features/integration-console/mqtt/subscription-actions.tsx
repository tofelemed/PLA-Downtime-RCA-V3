import type { IngestionJobView } from '@/api/v2/types/integrations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { JobCommandDialog } from '../jobs/job-command-dialog';
import { JobTransitions } from '../jobs/job-transitions';
import { allowedActions } from '../model/job-states';
import type { SubscriptionActionsState } from './hooks/use-subscription-actions';
import { MQTT_ACTION_TEXT } from './model/mqtt-job-text';

/**
 * pause / resume / drain / stop / start of the subscribe job at the right end of the card head (owner 14 Dec 2026):
 * small grey buttons, then "Audit trail". Each command asks for an audited reason; Stop confirms in the danger tone.
 */
export function SubscriptionCommands({ job, state }: { job: IngestionJobView | null; state: SubscriptionActionsState }) {
  const { canWriteIntegration } = useCapabilities();
  if (!job) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="mqtt-actions">
      {(canWriteIntegration ? allowedActions(job.state) : []).map((next) => (
        <Button key={next} size="sm" variant="secondary" onClick={() => state.setAction(next)} data-testid={`job-${next}`}>
          {MQTT_ACTION_TEXT[next].label}
        </Button>
      ))}
      <Button size="sm" variant="secondary" aria-expanded={state.trail} onClick={() => state.setTrail(!state.trail)} data-testid="job-trail-toggle">
        Audit trail
      </Button>
    </div>
  );
}

/** The job's audit trail when opened, and the command dialog, in the card body (the job's error is in the card's "!"). */
export function SubscriptionActionDetails({ job, timezone, state }: { job: IngestionJobView | null; timezone: string; state: SubscriptionActionsState }) {
  if (!job) return null;
  return (
    <>
      {state.trail && <JobTransitions jobId={job.id} timezone={timezone} />}
      <JobCommandDialog job={job} action={state.action} texts={MQTT_ACTION_TEXT} onClose={() => state.setAction(null)} />
    </>
  );
}
