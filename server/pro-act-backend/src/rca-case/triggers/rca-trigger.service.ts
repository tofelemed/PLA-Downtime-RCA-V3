import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { RcaPolicy } from '../../domain/rca/rca-policy';
import {
  evaluateTriggers,
  TriggerContext,
} from '../../domain/rca/rca-triggers';
import { AccountingPoliciesService } from '../../periods/accounting-policies.service';
import { ProductionEvent } from '../../production-event/production-event.entity';
import {
  activeHintRules,
  criticalAssetOf,
  cumulativeSecondsOf,
  occurrenceSecondsOf,
  openCaseOf,
  recentFailuresOf,
  triggerEventOf,
} from './trigger-inputs';
import { recordCandidates, TriggerResult } from './trigger-recorder';
import { withdrawRetracted, withdrawStale } from './trigger-withdrawer';

export { RCA_RECOMMENDED } from './trigger-recorder';
export type { TriggerResult } from './trigger-recorder';

/**
 * RCA01 / D17 trigger service (plan 3.9 step 2; every plant, RCA is v2 only): evaluates an event against
 * the `rca_policy` in force and the active `rca_trigger_hint` rules (pure `evaluateTriggers`), then records
 * each firing once under its idempotency key — a recommendation (`RCARecommended` on the outbox), a case
 * when the policy says `create`, or a link to the open case of the same problem (CA8). Open events fire
 * provisionally on elapsed time; their closure confirms the same evaluation, and a revision after which a
 * provisional firing no longer meets the policy withdraws it (`withdrawStale`); replays are suppressed
 * duplicates; a retraction withdraws the event's open recommendations (`withdrawRetractedIn`). It never
 * codes, closes or attributes loss to an event (T42: advisory events only recommend).
 * Cost and lost-quantity triggers fire on approval (`RcaApprovedTriggerService`).
 */
@Injectable()
export class RcaTriggerService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly policies: AccountingPoliciesService,
  ) {}

  /** Evaluates one event in its own transaction (sweep, tests). */
  evaluate(
    tenantId: string,
    eventId: string,
    now = new Date(),
  ): Promise<TriggerResult[]> {
    return this.dataSource.transaction((manager) =>
      this.evaluateIn(manager, { tenantId, eventId, now }),
    );
  }

  /** A retracted event's open recommendations are withdrawn (system mark `event-retraction`). */
  withdrawRetractedIn(
    manager: EntityManager,
    input: { tenantId: string; eventId: string; now: Date },
  ): Promise<string[]> {
    return withdrawRetracted(manager, input);
  }

  async evaluateIn(
    manager: EntityManager,
    input: { tenantId: string; eventId: string; now: Date },
  ): Promise<TriggerResult[]> {
    const stored = await manager
      .getRepository(ProductionEvent)
      .findOneBy({ id: input.eventId, tenantId: input.tenantId });
    if (!stored) return [];
    const event = triggerEventOf(stored);
    const resolved = await this.policies.resolveRca(
      manager,
      { tenantId: input.tenantId, unitId: event.unitId },
      event.start,
    );
    const context = await this.contextOf(manager, {
      tenantId: input.tenantId,
      now: input.now,
      stored,
      resolved,
    });
    const candidates = evaluateTriggers(event, context);
    const results = await recordCandidates(manager, {
      stored,
      candidates,
      policy: resolved.policy,
      now: input.now,
    });
    await withdrawStale(manager, { ...input, candidates });
    return results;
  }

  private async contextOf(
    manager: EntityManager,
    input: {
      tenantId: string;
      now: Date;
      stored: ProductionEvent;
      resolved: { id: string; version: number; policy: RcaPolicy };
    },
  ): Promise<TriggerContext> {
    const { tenantId, now, stored, resolved } = input;
    const { policy } = resolved;
    const event = triggerEventOf(stored);
    const modeInput = { tenantId, stored, event, policy };
    const occurrence = await occurrenceSecondsOf(manager, {
      tenantId,
      occurrenceId: stored.occurrenceId,
      now,
    });
    return {
      now,
      policy,
      policyRef: { id: resolved.id, version: resolved.version },
      rules: await activeHintRules(manager, tenantId),
      recentFailures: await recentFailuresOf(manager, modeInput),
      cumulativeSeconds: await cumulativeSecondsOf(manager, {
        ...modeInput,
        now,
      }),
      criticalAsset: await criticalAssetOf(manager, {
        tenantId,
        assetId: event.assetId,
        policy,
      }),
      openCaseId: await openCaseOf(manager, { tenantId, stored, policy }),
      occurrenceSeconds: occurrence.seconds,
      occurrenceOpen: occurrence.open,
    };
  }
}
