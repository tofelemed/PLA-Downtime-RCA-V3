import { HttpException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { runnerIdentity } from '../common/scheduling/runner-identity';
import { appConfig } from '../config/app-config';
import { notFound } from '../profiles/profile-errors';
import type { CadenceRebuildV2View } from '../v2/cadence/unit-period-grains-v2.view';
import { CadenceRequestsService } from './cadence-requests.service';
import { CadenceRebuildJob } from './entities/cadence-rebuild-job.entity';

type Outcome =
  | { state: 'completed'; result: CadenceRebuildV2View }
  | { state: 'failed'; code: string; message: string };

/** A job claimed more often than this (its worker kept dying) is failed, not applied again. */
const MAX_ATTEMPTS = 3;
/** An abandoned job is reclaimed this long after its lease expired, doubled per attempt. */
const RETRY_BACKOFF_SECONDS = 60;
/** The lease is renewed this many times per lease length while the rebuild runs. */
const RENEWALS_PER_LEASE = 3;

/**
 * Large PLA cadence approvals as worker jobs (P7 perf C, API04: 202 + job). Status reads in the caller's tenant and
 * unit scope; the worker claims a queued job (or one whose lease expired, after a back-off) with
 * `FOR UPDATE SKIP LOCKED`, applies the approval in one transaction (`CadenceRequestsService.applyQueued`) while it
 * renews the lease, and records the rebuild or the refusal code. A job claimed more than `MAX_ATTEMPTS` times fails.
 */
@Injectable()
export class CadenceRebuildJobsService {
  private readonly logger = new Logger(CadenceRebuildJobsService.name);

  constructor(
    @InjectRepository(CadenceRebuildJob)
    private readonly jobs: Repository<CadenceRebuildJob>,
    private readonly requests: CadenceRequestsService,
  ) {}

  /** A job of the caller's tenant on a unit the caller may see; 404 otherwise. */
  async get(
    context: RequestContext,
    jobId: string,
  ): Promise<CadenceRebuildJob> {
    const job = await scopedQuery(this.jobs, 'j', {
      context,
      unitProperty: 'unitId',
    })
      .andWhere('j.id = :jobId', { jobId })
      .getOne();
    if (!job) throw notFound('Cadence rebuild job');
    return job;
  }

  /** Processes queued (or abandoned) jobs until none is left; returns how many ran. */
  async runPending(owner = runnerIdentity()): Promise<number> {
    let processed = 0;
    for (
      let id = await this.claimNext(owner);
      id;
      id = await this.claimNext(owner)
    ) {
      await this.process(id, owner);
      processed += 1;
    }
    return processed;
  }

  private async claimNext(owner: string): Promise<string | null> {
    // UPDATE ... RETURNING answers [rows, rowCount] through TypeORM's postgres driver
    const [rows]: [Array<{ id: string }>, number] = await this.jobs.query(
      `UPDATE "cadence_rebuild_jobs" SET "state" = 'running', "lease_owner" = $1,
              "lease_expiry" = now() + make_interval(secs => $2), "attempts" = "attempts" + 1,
              "updated_at" = now(), "row_version" = "row_version" + 1
          WHERE "id" = (SELECT "id" FROM "cadence_rebuild_jobs"
                         WHERE "state" = 'queued'
                            OR ("state" = 'running' AND ("lease_expiry" IS NULL
                                OR "lease_expiry" + make_interval(secs => $3 * power(2, greatest("attempts" - 1, 0))) < now()))
                         ORDER BY "created_at" LIMIT 1 FOR UPDATE SKIP LOCKED)
          RETURNING "id"`,
      [owner, appConfig().CADENCE_REBUILD_LEASE_SECONDS, RETRY_BACKOFF_SECONDS],
    );
    return rows[0]?.id ?? null;
  }

  private async process(jobId: string, owner: string): Promise<void> {
    const job = await this.jobs.findOneByOrFail({ id: jobId });
    if (job.attempts > MAX_ATTEMPTS) {
      await this.finish(jobId, owner, {
        state: 'failed',
        code: 'ATTEMPTS_EXHAUSTED',
        message: 'the rebuild was attempted too often',
      });
      return;
    }
    const stopRenewing = this.renewWhileRunning(jobId, owner);
    let outcome: Outcome;
    try {
      const result = await this.requests.applyQueued(job);
      outcome = { state: 'completed', result };
    } catch (error: unknown) {
      outcome = this.describe(jobId, error);
    } finally {
      stopRenewing();
    }
    await this.finish(jobId, owner, outcome);
  }

  /** Extends the lease while the rebuild transaction runs, so no other worker reclaims a live job. */
  private renewWhileRunning(jobId: string, owner: string): () => void {
    const seconds = appConfig().CADENCE_REBUILD_LEASE_SECONDS;
    const timer = setInterval(
      () => void this.renewLease(jobId, owner, seconds),
      (seconds * 1000) / RENEWALS_PER_LEASE,
    );
    timer.unref();
    return () => clearInterval(timer);
  }

  private async renewLease(
    jobId: string,
    owner: string,
    seconds: number,
  ): Promise<void> {
    try {
      await this.jobs.query(
        `UPDATE "cadence_rebuild_jobs" SET "lease_expiry" = now() + make_interval(secs => $3), "updated_at" = now()
          WHERE "id" = $1 AND "lease_owner" = $2`,
        [jobId, owner, seconds],
      );
    } catch (error: unknown) {
      this.logger.warn(
        `Cadence rebuild job ${jobId}: lease renewal failed (${error instanceof Error ? error.message : String(error)})`,
      );
    }
  }

  private async finish(
    jobId: string,
    owner: string,
    outcome: Outcome,
  ): Promise<void> {
    const failed = outcome.state === 'failed';
    await this.jobs.query(
      `UPDATE "cadence_rebuild_jobs" SET "state" = $3, "result" = $4::jsonb, "error_code" = $5,
              "error_message" = $6, "finished_at" = now(), "lease_owner" = NULL, "lease_expiry" = NULL,
              "updated_at" = now(), "row_version" = "row_version" + 1
        WHERE "id" = $1 AND "lease_owner" = $2`,
      [
        jobId,
        owner,
        outcome.state,
        failed ? null : JSON.stringify(outcome.result),
        failed ? outcome.code : null,
        failed ? outcome.message : null,
      ],
    );
  }

  /** Error code and message for the job record; never SQL or stack traces. */
  private describe(jobId: string, error: unknown): Outcome {
    if (error instanceof HttpException) {
      const body = error.getResponse();
      const code =
        typeof body === 'object' && body !== null && 'code' in body
          ? String(body.code)
          : `HTTP_${error.getStatus()}`;
      return { state: 'failed', code, message: error.message };
    }
    this.logger.error(
      `Cadence rebuild job ${jobId} failed`,
      error instanceof Error ? error.stack : String(error),
    );
    return {
      state: 'failed',
      code: 'INTERNAL_ERROR',
      message: 'The rebuild failed',
    };
  }
}
