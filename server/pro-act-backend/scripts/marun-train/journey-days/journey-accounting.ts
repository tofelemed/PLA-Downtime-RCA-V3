/**
 * The declared days of the October journeys, each step kept when already done: omid codes 29 Oct's loss with one
 * reason, leila splits each day's loss by tonnes; sara recomputes and submits; another manager approves (never the
 * submitter, never the person who reopened the day); a manager certifies. Reza reopens 29 Oct after its three late
 * stops, so maryam approves revision 2 and reza certifies it.
 */
import { PersonKey, UNIT } from '../train-catalog';
import { plaEventId } from '../test-weeks/messages';
import { awaitJob, certifyOutcome } from '../test-weeks/week-workflow';
import { reasonId, unitId } from '../test-weeks/week-context';
import { eventOf, Journey, purpose } from './journey-context';
import { JOURNEY_PLA, JourneyDate } from './journey-schedule';
import { dayPeriodId } from './journey-setup';

interface Reconciliation {
  revision: {
    revision: number;
    lifecycle: string;
    submittedHash: string | null;
  };
  publishedRevision: number | null;
  baseRunId: string | null;
  contentHash: string;
}

interface DayView {
  certification: { state: string } | null;
}

export interface DayRoles {
  /** the revision these people take through (a later revision means the step is behind the day) */
  revision: number;
  submitter: PersonKey;
  approver: PersonKey;
  certifier: PersonKey;
  /** the certification comment (also tells two certifications of one day apart) */
  comment: string;
}

const reconciliationOf = (journey: Journey, periodId: string) =>
  journey.ctx
    .admin()
    .get<Reconciliation>(`/v2/production-periods/${periodId}/reconciliation`);

async function patchLoss(
  journey: Journey,
  date: JourneyDate,
  person: PersonKey,
  body: Record<string, unknown>,
): Promise<void> {
  const event = await eventOf(journey, plaEventId(date, null));
  await journey.ctx
    .as(person)
    .call('PATCH', `/v2/production-events/${event.id}`, body, {
      ifMatch: event.rowVersion,
    });
}

/** omid codes the operator's one reason (29 Oct), then leila splits the loss by tonnes (Σ = the shortfall). */
export async function codeDeclaredLoss(
  journey: Journey,
  date: JourneyDate,
): Promise<void> {
  const pla = JOURNEY_PLA[date];
  const event = await eventOf(journey, plaEventId(date, null));
  const weights =
    (event as { reasonWeights?: unknown[] | null }).reasonWeights ?? [];
  if (weights.length >= pla.split.length) {
    journey.ctx.tally.kept('declared losses coded');
    return;
  }
  if (pla.operatorReason && !event.reasonCodeId)
    await patchLoss(journey, date, 'omid', {
      reasonCodeId: reasonId(journey, pla.operatorReason),
      changeReason: 'Main cause from the shift log',
    });
  await patchLoss(journey, date, 'leila', {
    reasonWeights: pla.split.map((r) => ({
      reasonCodeId: reasonId(journey, r.reasonCode),
      quantity: r.quantity.toFixed(3),
    })),
    changeReason: 'Declared loss split by tonnes from the shift log',
  });
  journey.ctx.tally.created('declared losses coded');
}

async function recompute(
  journey: Journey,
  periodId: string,
  why: string,
): Promise<void> {
  const accepted = await journey.ctx.as('sara').post<{
    jobId: string;
  }>(`/v2/production-periods/${periodId}/recompute`, { reason: why }, purpose(journey, `recompute ${periodId}`));
  await awaitJob(journey, accepted.jobId);
}

async function submit(
  journey: Journey,
  periodId: string,
  person: PersonKey,
): Promise<void> {
  const rec = await reconciliationOf(journey, periodId);
  if (rec.revision.lifecycle !== 'draft') return;
  if (!rec.baseRunId)
    throw new Error(`period ${periodId} has no calculation run`);
  await journey.ctx.as(person).post(
    `/v2/production-periods/${periodId}/submit`,
    {
      revision: rec.revision.revision,
      runId: rec.baseRunId,
      contentHash: rec.contentHash,
      comment: 'Reconciled against the shift log',
    },
    purpose(journey, `submit ${periodId} revision ${rec.revision.revision}`),
  );
}

async function approve(
  journey: Journey,
  periodId: string,
  person: PersonKey,
): Promise<void> {
  const rec = await reconciliationOf(journey, periodId);
  if (rec.revision.lifecycle !== 'in_review' || !rec.revision.submittedHash)
    return;
  await journey.ctx.as(person).post(
    `/v2/production-periods/${periodId}/approve`,
    {
      revision: rec.revision.revision,
      submittedHash: rec.revision.submittedHash,
      comment: 'Checked against the shift log',
    },
    purpose(journey, `approve ${periodId} revision ${rec.revision.revision}`),
  );
}

async function certify(
  journey: Journey,
  date: JourneyDate,
  roles: DayRoles,
): Promise<void> {
  const result = await journey.ctx.as(roles.certifier).call(
    'POST',
    `/v2/production-days/${unitId(journey, UNIT.code)}/${date}/certify`,
    { comment: roles.comment },
    {
      command: purpose(journey, `certify ${date} ${roles.comment}`),
      accept: [409],
    },
  );
  const outcome = certifyOutcome(result, date);
  if (outcome === 'kept') journey.ctx.tally.kept('days certified');
  else journey.ctx.tally.created('days certified');
}

/** Recompute, submit, approve and certify the day period of `date` with the people of `roles`. */
export async function certifyDay(
  journey: Journey,
  date: JourneyDate,
  roles: DayRoles,
): Promise<void> {
  const periodId = await dayPeriodId(journey, date);
  const rec = await reconciliationOf(journey, periodId);
  if (rec.revision.revision !== roles.revision) {
    journey.ctx.tally.kept(`revision ${roles.revision} certified`);
    return;
  }
  if (rec.revision.lifecycle === 'draft')
    await recompute(
      journey,
      periodId,
      'Intake, coding and verification of the day complete',
    );
  await submit(journey, periodId, roles.submitter);
  await approve(journey, periodId, roles.approver);
  await certify(journey, date, roles);
}

/** reza reopens the certified day once revision `after` is approved (a new draft revision over the published one). */
export async function reopenDay(
  journey: Journey,
  date: JourneyDate,
  after: number,
  reason: string,
): Promise<void> {
  const periodId = await dayPeriodId(journey, date);
  const rec = await reconciliationOf(journey, periodId);
  if (
    rec.revision.lifecycle !== 'approved' ||
    rec.publishedRevision !== after
  ) {
    journey.ctx.tally.kept('days reopened');
    return;
  }
  await journey.ctx
    .as('reza')
    .post(
      `/v2/production-periods/${periodId}/revise`,
      { approvedRevision: rec.publishedRevision, reason },
      purpose(
        journey,
        `revise ${periodId} after revision ${rec.publishedRevision}`,
      ),
    );
  journey.ctx.tally.created('days reopened');
}

/** True when the day of `date` is certified. */
export async function isCertified(
  journey: Journey,
  date: JourneyDate,
): Promise<boolean> {
  const day = await journey.ctx
    .admin()
    .get<DayView>(`/v2/production-days/${unitId(journey, UNIT.code)}/${date}`);
  return day.certification?.state === 'certified';
}
