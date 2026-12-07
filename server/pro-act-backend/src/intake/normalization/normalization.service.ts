import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { appConfig } from '../../config/app-config';
import { backoffSeconds } from '../../common/helpers/time-bounds';
import { InProcessEventBus } from '../../common/outbox/in-process-event-bus';
import { InboxOutcome, InboxService } from '../../common/outbox/inbox.service';
import { PublishedMessage } from '../../common/outbox/outbox-transport';
import {
  CanonicalEnvelope,
  EnvelopeKind,
} from '../envelope/canonical-envelope';
import { SourceObject } from '../entities/source-object.entity';
import {
  ObjectKey,
  recordException,
  resolveOpenExceptions,
} from '../exceptions/exception-store';
import { normalizationKey } from '../intake.service';
import { NormalizationTicket, RawAcceptedPayload } from '../intake.types';
import { findRaw } from '../raw-store';
import { markNormalized } from '../source-object-store';
import {
  LinkedQuarantine,
  NormalizationHandlerRegistry,
  NormalizationInput,
  NormalizationResult,
} from './normalization-handler';
import { isTransientError } from './transient-error';

const CONSUMER = 'normalization';

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** A transient handler failure on its way out of the inbox transaction, to be retried after a backoff. */
class TransientRetry extends Error {
  constructor(readonly failure: unknown) {
    super(failure instanceof Error ? failure.message : String(failure));
  }
}
/** Kinds whose every revision carries the complete value: only the newest revision is applied. */
const SNAPSHOT_KINDS: ReadonlySet<EnvelopeKind> = new Set([
  'measurement',
  'state',
  'output_event',
]);

/**
 * Consumer of `RawAccepted` (plan 1.5 step 6): loads the retained raw row, routes it by kind/source to
 * a registered handler, then records the result on the source object — applied (canonical event linked,
 * open exceptions resolved) or quarantined (`ingestion_exceptions` with the handler's error code), or
 * applied with linked quarantine rows kept open (an event created uncoded, plan 1.8; a gateway stop's unknown
 * equipment and reason, P3 3.4). The inbox key makes each request take effect once, whether it arrives inline
 * (PI pull, replay) or through the outbox relay. A quarantined record still counts as accepted for cursor purposes.
 *
 * Revisions of an interval event (and its retraction) are normalised in order (design §4.2 stage 13):
 * intake only requests normalisation for provably newer versions, and the outbox relay publishes the
 * `RawAccepted` rows of one source object (`aggregate_id = connection:object`) in id order, so a burst
 * `open → close → update → delete` ends exactly like the same messages spaced out: one event with one
 * revision per message, retracted last. Snapshot kinds (measurement, state, output) are different:
 * each revision carries the complete value, so an older one is skipped as `superseded` once a newer
 * revision of the same object exists — otherwise a re-read sample would be stored twice.
 */
@Injectable()
export class NormalizationService implements OnModuleInit {
  private readonly logger = new Logger(NormalizationService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly registry: NormalizationHandlerRegistry,
    private readonly inbox: InboxService,
    private readonly bus: InProcessEventBus,
  ) {}

  onModuleInit(): void {
    this.bus.subscribe('RawAccepted', (message) => this.consume(message));
  }

  /**
   * Runs the request under its inbox key; `duplicate` when it already took effect. A transient handler failure
   * leaves the inbox transaction (its claim rolls back) and the backoff sleep runs outside it, so no pooled
   * connection is held while waiting; the next attempt claims the key again.
   */
  async normalize(
    ticket: NormalizationTicket,
    hints?: unknown,
  ): Promise<InboxOutcome<NormalizationResult>> {
    const delivery = {
      key: ticket.key,
      tenantId: ticket.tenantId,
      consumer: CONSUMER,
      type: 'RawAccepted',
    };
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.inbox.runOnce(delivery, () =>
          this.process(ticket, { hints, attempt }),
        );
      } catch (error) {
        if (!(error instanceof TransientRetry)) throw error;
        await delay(backoffSeconds(attempt - 1, 0.25, 4) * 1000);
      }
    }
  }

  private async consume(message: PublishedMessage): Promise<void> {
    const payload = message.payload as unknown as RawAcceptedPayload;
    await this.normalize({ ...payload, key: normalizationKey(message.id) });
  }

  private async process(
    ticket: NormalizationTicket,
    request: { hints: unknown; attempt: number },
  ): Promise<NormalizationResult> {
    const { latestRawId, ...input } = await this.loadInput(
      ticket,
      request.hints,
    );
    if (
      SNAPSHOT_KINDS.has(input.envelope.kind) &&
      latestRawId !== (input.raw.originalRawId ?? input.raw.id)
    ) {
      // a newer complete value of this sample/state was accepted meanwhile; its own request applies it
      return {
        status: 'applied',
        outcome: 'superseded',
        canonicalEventId: null,
      };
    }
    const result = await this.run(input, request.attempt);
    await this.record(ticket, input, result);
    return result;
  }

  private async loadInput(
    ticket: NormalizationTicket,
    hints?: unknown,
  ): Promise<NormalizationInput & { latestRawId: string | null }> {
    const manager = this.dataSource.manager;
    const raw = await findRaw(manager, {
      rawId: ticket.rawId,
      receivedAt: new Date(ticket.receivedAt),
    });
    if (!raw?.payload) {
      throw new Error(`raw observation ${ticket.rawId} not found`);
    }
    const object = await manager.findOne(SourceObject, {
      where: keyOf(ticket),
      select: { id: true, canonicalEventId: true, latestRawId: true },
    });
    return {
      raw,
      envelope: raw.payload as unknown as CanonicalEnvelope,
      canonicalEventId: object?.canonicalEventId ?? null,
      hints,
      latestRawId: object?.latestRawId ?? null,
    };
  }

  /**
   * One attempt of the handler. Handler failures are quarantined (`processing_failed`), never lost; replay retries
   * them. A transient failure (a deadlock, a lost connection: `isTransientError`) before the last of
   * `NORMALIZATION_RETRY_ATTEMPTS` attempts throws `TransientRetry`, which `normalize` retries after
   * `backoffSeconds(attempt, 0.25, 4)` (I11); anything else is quarantined at once. Failures outside the handler
   * (loading the raw row, recording the result) are not caught here: they reach the outbox relay, which retries.
   */
  async run(
    input: NormalizationInput,
    attempt = 1,
  ): Promise<NormalizationResult> {
    const handler = this.registry.find(input.envelope);
    if (!handler) {
      return {
        status: 'quarantined',
        outcome: 'no_handler',
        errorCode: 'no_handler',
        detail: {
          reason: `No normaliser for ${input.envelope.sourceType} ${input.envelope.kind} yet`,
        },
      };
    }
    try {
      return await handler.handle(input);
    } catch (error) {
      const transient = isTransientError(error);
      if (transient && attempt < appConfig().NORMALIZATION_RETRY_ATTEMPTS) {
        throw new TransientRetry(error);
      }
      return this.failed(handler.name, input, error, { attempt, transient });
    }
  }

  private failed(
    handler: string,
    input: NormalizationInput,
    error: unknown,
    tries: { attempt: number; transient: boolean },
  ): NormalizationResult {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.warn(
      `${handler} failed on raw ${input.raw.id} (attempt ${tries.attempt}${tries.transient ? ', transient' : ''}): ${message}`,
    );
    return {
      status: 'quarantined',
      outcome: 'failed',
      errorCode: 'processing_failed',
      detail: {
        reason: message.slice(0, 2000),
        handler,
        attempts: tries.attempt,
        ...(tries.transient ? { transient: true } : {}),
      },
    };
  }

  private async record(
    ticket: NormalizationTicket,
    input: NormalizationInput,
    result: NormalizationResult,
  ): Promise<void> {
    const key = keyOf(ticket);
    const rawId = input.raw.originalRawId ?? input.raw.id;
    const quarantines = quarantinesOf(result);
    await this.dataSource.transaction(async (manager) => {
      if (result.status === 'applied') {
        await markNormalized(manager, key, {
          rawId,
          canonicalEventId: result.canonicalEventId,
        });
        await resolveOpenExceptions(
          manager,
          key,
          {
            rawId: input.raw.id,
            replayRunId: ticket.replayRunId,
            outcome: result.outcome,
          },
          quarantines.map((entry) => entry.errorCode),
        );
      }
      for (const quarantine of quarantines) {
        await recordException(manager, {
          ...key,
          rawId: input.raw.id,
          rawReceivedAt: input.raw.receivedAt,
          errorCode: quarantine.errorCode,
          detail: { ...quarantine.detail, replayRunId: ticket.replayRunId },
        });
      }
    });
  }
}

/** The rows to park: the handler's quarantine, or those linked to an applied record (each with its event). */
export function quarantinesOf(result: NormalizationResult): LinkedQuarantine[] {
  if (result.status === 'quarantined') {
    return [{ errorCode: result.errorCode, detail: result.detail }];
  }
  return (result.quarantines ?? []).map((entry) => ({
    errorCode: entry.errorCode,
    detail: { ...entry.detail, canonicalEventId: result.canonicalEventId },
  }));
}

function keyOf(ticket: NormalizationTicket): ObjectKey {
  return {
    tenantId: ticket.tenantId,
    connectionId: ticket.connectionId,
    sourceObjectId: ticket.sourceObjectId,
  };
}
