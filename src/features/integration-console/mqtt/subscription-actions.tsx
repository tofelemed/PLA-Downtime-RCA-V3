import type { IngestionJobView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DANGER_APART } from '../components/band-links';
import { JobCommandDialog } from '../jobs/job-command-dialog';
import { JobTransitions } from '../jobs/job-transitions';
import { allowedActions } from '../model/job-states';
import type { SubscriptionActionsState } from './hooks/use-subscription-actions';
import { MQTT_ACTION_TEXT } from './model/mqtt-job-text';

/**
 * pause / resume / drain / stop / start of the subscribe job as the card head's commands (page 56 ruling 18 / C18):
 * outline, Stop in the danger tone and set apart, "Audit trail" ghost. Each asks for an audited reason.
 */
export function SubscriptionCommands({ job, state }: { job: IngestionJobView | null; state: SubscriptionActionsState }) {
  const { canWriteIntegration } = useCapabilities();
  if (!job) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="mqtt-actions">
      {(canWriteIntegration ? allowedActions(job.state) : []).map((next) => (
        <Button key={next} variant="outline" className={MQTT_ACTION_TEXT[next].destructive ? DANGER_APART : undefined} onClick={() => state.setAction(next)} data-testid={`job-${next}`}>
          {MQTT_ACTION_TEXT[next].label}
        </Button>
      ))}
      <Button variant="ghost" aria-expanded={state.trail} onClick={() => state.setTrail(!state.trail)} data-testid="job-trail-toggle">
        Audit trail
      </Button>
    </div>
  );
}

/** The job's error, its audit trail when opened, and the command dialog, in the card body. */
export function SubscriptionActionDetails({ job, timezone, state }: { job: IngestionJobView | null; timezone: string; state: SubscriptionActionsState }) {
  if (!job) return null;
  return (
    <div className="space-y-2">
      {job.lastError && (
        <details className="text-xs text-danger">
          <summary className="cursor-pointer">The subscription reported an error — details</summary>
          <p className="break-all">{job.lastError}</p>
        </details>
      )}
      {state.trail && <JobTransitions jobId={job.id} timezone={timezone} />}
      <JobCommandDialog job={job} action={state.action} texts={MQTT_ACTION_TEXT} onClose={() => state.setAction(null)} />
    </div>
  );
}
