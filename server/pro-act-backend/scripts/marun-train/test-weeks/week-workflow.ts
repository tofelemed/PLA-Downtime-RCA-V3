/**
 * P4 4.11a: recalculation and the period workflow of the test weeks. Every Extruder1 period of the window is
 * recomputed (one job each, awaited); sara submits 1–9 Nov, reza approves 1–6 Nov (7–9 stay in review), maryam
 * certifies 1–4 Nov. Re-runnable: a submitted or approved revision and a certified day (409 DAY_CERTIFIED) are kept.
 */
import { setTimeout as sleep } from 'timers/promises';
import { ApiResult } from '../../demo-showcase/showcase-client';
import { UNIT } from '../train-catalog';
import { WINDOW, WORKFLOW } from './schedule';
import { unitId, Week } from './week-context';

interface PeriodRow {
  id: string;
  localDate: string;
  shiftName: string | null;
  isExcluded: boolean;
}

interface Reconciliation {
  revision: {
    revision: number;
    lifecycle: string;
    submittedHash: string | null;
  };
  baseRunId: string | null;
  contentHash: string;
}

interface JobState {
  state: string;
  errorCode?: string | null;
}

const JOB_POLL_MS = 2_000;
const JOB_LIMIT_MS = 5 * 60_000;

async function windowPeriods(week: Week): Promise<PeriodRow[]> {
  const periods = await week.ctx
    .admin()
    .listAll<PeriodRow>('/v2/production-periods', {
      unitIds: unitId(week, UNIT.code),
      from: WINDOW.from,
      to: WINDOW.to,
    });
  return periods
    .filter((p) => !p.isExcluded)
    .sort((a, b) => a.localDate.localeCompare(b.localDate));
}

export async function awaitJob(week: Week, jobId: string): Promise<void> {
  const deadline = Date.now() + JOB_LIMIT_MS;
  for (;;) {
    const job = await week.ctx
      .admin()
      .get<JobState>(`/v2/actuals-jobs/${jobId}`);
    if (job.state === 'completed') return;
    if (job.state === 'failed')
      throw new Error(
        `recompute job ${jobId} failed: ${job.errorCode ?? 'no code'}`,
      );
    if (Date.now() > deadline)
      throw new Error(
        `recompute job ${jobId} still ${job.state} after 5 minutes`,
      );
    await sleep(JOB_POLL_MS);
  }
}

export async function recomputeWindow(week: Week): Promise<void> {
  for (const period of await windowPeriods(week)) {
    const accepted = await week.ctx.as('sara').post<{
      jobId: string;
    }>(`/v2/production-periods/${period.id}/recompute`, { reason: 'Test weeks: intake, coding and verification complete' }, `recompute ${period.id}`);
    await awaitJob(week, accepted.jobId);
    week.ctx.tally.created('periods recomputed');
  }
}

const reconciliationOf = (week: Week, periodId: string) =>
  week.ctx
    .admin()
    .get<Reconciliation>(`/v2/production-periods/${periodId}/reconciliation`);

async function submit(week: Week, period: PeriodRow): Promise<void> {
  const rec = await reconciliationOf(week, period.id);
  if (rec.revision.lifecycle !== 'draft') {
    week.ctx.tally.kept('periods submitted');
    return;
  }
  if (!rec.baseRunId)
    throw new Error(
      `period ${period.localDate} ${period.shiftName ?? 'day'} has no calculation run`,
    );
  await week.ctx.as('sara').post(
    `/v2/production-periods/${period.id}/submit`,
    {
      revision: rec.revision.revision,
      runId: rec.baseRunId,
      contentHash: rec.contentHash,
      comment: 'Reconciled against the shift log',
    },
    `submit ${period.id}`,
  );
  week.ctx.tally.created('periods submitted');
}

async function approve(week: Week, period: PeriodRow): Promise<void> {
  const rec = await reconciliationOf(week, period.id);
  if (rec.revision.lifecycle !== 'in_review' || !rec.revision.submittedHash) {
    week.ctx.tally.kept('periods approved');
    return;
  }
  await week.ctx.as('reza').post(
    `/v2/production-periods/${period.id}/approve`,
    {
      revision: rec.revision.revision,
      submittedHash: rec.revision.submittedHash,
      comment: 'Checked against the shift log',
    },
    `approve ${period.id}`,
  );
  week.ctx.tally.created('periods approved');
}

const lastInReview = WORKFLOW.inReview[WORKFLOW.inReview.length - 1];

export async function submitAndApprove(week: Week): Promise<void> {
  for (const period of await windowPeriods(week)) {
    if (period.localDate > lastInReview) continue;
    await submit(week, period);
    if (period.localDate <= WORKFLOW.approvedThrough)
      await approve(week, period);
  }
}

/**
 * 200 is a new certification and 409 `DAY_CERTIFIED` a kept one (re-run). Any other 409 (an idempotency replay still
 * in flight or a mismatched key) leaves the day's state unknown, so the run stops (P4 review #5).
 */
export function certifyOutcome(
  result: ApiResult<unknown>,
  date: string,
): 'created' | 'kept' {
  if (result.status !== 409) return 'created';
  const body = result.body as { code?: unknown } | undefined;
  if (body?.code === 'DAY_CERTIFIED') return 'kept';
  throw new Error(
    `certify ${date} → HTTP 409 ${JSON.stringify(result.body ?? null).slice(0, 300)}`,
  );
}

export async function certifyDays(week: Week): Promise<void> {
  const ext1 = unitId(week, UNIT.code);
  const dates = [
    ...new Set((await windowPeriods(week)).map((p) => p.localDate)),
  ];
  for (const date of dates.filter((d) => d <= WORKFLOW.certifiedThrough)) {
    const result = await week.ctx
      .as('maryam')
      .call(
        'POST',
        `/v2/production-days/${ext1}/${date}/certify`,
        { comment: 'Day checked and certified' },
        { command: `certify ${date}`, accept: [409] },
      );
    if (certifyOutcome(result, date) === 'kept')
      week.ctx.tally.kept('days certified');
    else week.ctx.tally.created('days certified');
  }
}
