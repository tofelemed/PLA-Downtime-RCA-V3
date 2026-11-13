import { usePeriodSla } from '@/api/v2/queries/period-sla';
import type { PeriodSlaDetailView } from '@/api/v2/types/period-sla';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { roleLabel } from '@/features/ux-kit/labels';
import { DurationText } from '@/features/ux-kit/duration-text';
import { Section } from '@/features/ux-kit/page-layout';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { deadlinesHelp } from '../model/review-card-help';
import { HOLD_KIND_LABELS, SLA_STAGE_LABELS } from '../model/sla-labels';
import { failedLineLabel } from '../model/failed-lines';
import { HoldControls } from './hold-controls';
import { SlaBadges } from './sla-badges';
import { SlaDataState } from './sla-data-state';

type Rejection = NonNullable<PeriodSlaDetailView['lastRejection']>;

/** The last return: when, the corrected submission's due time, the failed lines and the escalation; the reason is in the note under the strip (ruling 9). */
function RejectionFacts({ view, rejection, timezone }: { view: ReconciliationView; rejection: Rejection; timezone: string }) {
  return (
    <div data-testid="sla-rejection" className="space-y-1">
      <p>
        Returned <PlantTime iso={rejection.at} tz={timezone} short />
        {rejection.resubmitDueAt && (
          <>
            {' '}
            — corrected submission due <PlantTime iso={rejection.resubmitDueAt} tz={timezone} short />
          </>
        )}
      </p>
      {rejection.failedLines.length > 0 && (
        <ul className="list-disc pl-5" data-testid="sla-failed-lines">
          {rejection.failedLines.map((ref) => (
            <li key={ref}>{failedLineLabel(view, ref)}</li>
          ))}
        </ul>
      )}
      {rejection.escalated && <p>Rejection {rejection.rejection} of this revision — escalated to {roleLabel(rejection.escalatedTo)}.</p>}
    </div>
  );
}

/**
 * Deadlines of the period (SME R3 / R6), the "Deadlines" card (page 10 ruling 21): the server's due times, overdue
 * verdict and escalation, the open "waiting for data" hold and the latest return. Left out when the stage is done and
 * nothing is held or returned (the strip's "Approved" says it); the SLA policy version is in its help.
 */
export function SlaPanel({ view, timezone }: { view: ReconciliationView; timezone: string }) {
  const { canWritePeriods } = useCapabilities();
  const query = usePeriodSla(view.periodId);
  const detail = query.data;
  if (!detail) return null;
  const { sla, lastRejection } = detail;
  const openHold = detail.holds.find((h) => h.endedAt === null) ?? null;
  const rejection = lastRejection && view.revision.lifecycle === 'draft' ? lastRejection : null;
  if (sla.stage === 'done' && !openHold && !rejection) return null;
  return (
    <Section title="Deadlines" headingLevel={3} help={deadlinesHelp(sla.policyVersion ?? null)}>
      <div className="space-y-2 rounded-md border p-3 text-sm" data-testid="sla-panel" data-stage={sla.stage}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{SLA_STAGE_LABELS[sla.stage]}</span>
          <SlaBadges sla={sla} />
          {sla.stage !== 'done' && <SlaDataState periodId={view.periodId} onHold={sla.onHold} />}
          {canWritePeriods && sla.stage !== 'done' && <HoldControls detail={detail} />}
        </div>
        {sla.stage !== 'done' && (
          <p>
            Submit by <PlantTime iso={sla.submitDueAt} tz={timezone} short /> · approve by <PlantTime iso={sla.approveDueAt} tz={timezone} short /> · open for <DurationText seconds={sla.ageSeconds} />
            {sla.pausedSeconds > 0 && <> (<DurationText seconds={sla.pausedSeconds} /> waiting for data not counted)</>}
          </p>
        )}
        {openHold && (
          <p data-testid="sla-hold">
            Waiting for {HOLD_KIND_LABELS[openHold.kind].toLowerCase()} since <PlantTime iso={openHold.startedAt} tz={timezone} short />: {openHold.reason}
          </p>
        )}
        {rejection && <RejectionFacts view={view} rejection={rejection} timezone={timezone} />}
      </div>
    </Section>
  );
}
