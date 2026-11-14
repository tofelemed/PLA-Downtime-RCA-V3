import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { ImportRowError } from '../domain/profiles/rate-import-rows';
import { RateImport, RateImportCounts } from './entities/rate-import.entity';
import { checkImport, failedCounts } from './rate-import-apply';

type Outcome =
  | { state: 'awaiting_approval'; counts: RateImportCounts }
  | { state: 'failed'; counts: RateImportCounts; report: ImportRowError[] };

/**
 * Worker side of rate imports (plan 2.2 step 4): claims one queued document at a time (`FOR UPDATE
 * SKIP LOCKED`) and checks it in the same transaction — a crash leaves it queued. A document is
 * taken whole or not at all: any invalid row fails it with a report of every error. A valid document
 * waits for another manager approver (`awaiting_approval`, owner D24, page 53 Ask 53.2): nothing is
 * stored until `RateImportDecisionsService.approve` checks it again, retires the earlier revision's rows
 * and inserts the new rows as approved versions, in one transaction.
 */
@Injectable()
export class RateImportRunner {
  private readonly logger = new Logger(RateImportRunner.name);

  constructor(
    @InjectRepository(RateImport)
    private readonly imports: Repository<RateImport>,
  ) {}

  /** Processes queued imports until none is left; returns how many ran. */
  async runPending(): Promise<number> {
    let processed = 0;
    for (;;) {
      const claimed = await this.runNext();
      if (claimed === null) return processed;
      processed += 1;
    }
  }

  /** One queued import (its id), or null when the queue is empty. */
  private async runNext(): Promise<string | null> {
    // set inside the transaction callback (a holder, so the type is not narrowed to null here)
    const claim: { id: string | null } = { id: null };
    try {
      return await this.imports.manager.transaction(async (manager) => {
        const rows = await manager.query<Array<{ id: string }>>(
          `SELECT "id" FROM "rate_imports" WHERE "state" = 'queued' ORDER BY "created_at" LIMIT 1 FOR UPDATE SKIP LOCKED`,
        );
        if (rows.length === 0) return null;
        claim.id = rows[0].id;
        const job = await manager.findOneByOrFail(RateImport, {
          id: rows[0].id,
        });
        await finish(manager, job, await this.apply(manager, job));
        return job.id;
      });
    } catch (error: unknown) {
      if (claim.id === null) throw error;
      this.logger.error(
        `Rate import ${claim.id} failed`,
        error instanceof Error ? error.stack : String(error),
      );
      await this.markBroken(claim.id);
      return claim.id;
    }
  }

  /** Checks the document; a valid one waits for approval with the rows it would import, nothing stored. */
  private async apply(
    manager: EntityManager,
    job: RateImport,
  ): Promise<Outcome> {
    const checked = await checkImport(manager, job);
    if (checked.errors.length > 0) {
      const report = checked.errors;
      return {
        state: 'failed',
        counts: failedCounts(checked.total, report),
        report,
      };
    }
    return {
      state: 'awaiting_approval',
      counts: {
        rows: checked.total,
        inserted: 0,
        retired: 0,
        errors: 0,
      },
    };
  }

  /** An unexpected error (not a row error): the document is failed so the queue moves on. */
  private async markBroken(id: string): Promise<void> {
    await this.imports.update(
      { id, state: 'queued' },
      {
        state: 'failed',
        finishedAt: new Date(),
        report: [
          {
            line: 0,
            code: 'internal_error',
            message: 'the import could not be processed',
          },
        ],
      },
    );
  }
}

async function finish(
  manager: EntityManager,
  job: RateImport,
  outcome: Outcome,
): Promise<void> {
  job.state = outcome.state;
  job.counts = outcome.counts;
  job.report = outcome.state === 'failed' ? outcome.report : [];
  job.finishedAt = new Date();
  await manager.save(job);
}
