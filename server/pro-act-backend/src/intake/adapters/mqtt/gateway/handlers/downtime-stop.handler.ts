import { Injectable, OnModuleInit } from '@nestjs/common';
import { EventFacts } from '../../../../../production-event/revisions/event-facts';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import { EventIngestService } from '../../../../events/event-ingest.service';
import {
  LinkedQuarantine,
  NormalizationHandler,
  NormalizationHandlerRegistry,
  NormalizationInput,
  NormalizationResult,
} from '../../../../normalization/normalization-handler';
import { GatewayCodeResolver } from '../codes/gateway-code-resolver.service';
import { DowntimeStopMessage } from '../message-types/downtime-stop';
import {
  gatewayEventColumns,
  GatewayEventTarget,
  GatewayEventWrite,
  gatewayMessageOf,
  isGatewayEnvelope,
  piSourceFact,
  writeGatewayEvent,
} from './gateway-message';
import { unknownEquipment, unknownStopReason } from './linked-quarantines';

/** Outcomes that wrote the stop: its plant date is compared with the stated one (P4 4.7, `production_date_mismatch`). */
const STORED_OUTCOMES: ReadonlySet<string> = new Set([
  'created',
  'updated',
  'unchanged',
  'duplicate',
]);

/** The stop's equipment and reason as looked up, with the rows to keep open for the unknown ones. */
interface StopCodes {
  assetId?: string;
  reasonCodeId?: string;
  quarantines: LinkedQuarantine[];
}

/**
 * Normaliser of `downtime_stop` (06 §3.2): one stop per unit (`downtime:<event_id>` of its connection), open while
 * `end_time` is null, closed and corrected by higher revisions, retracted by `CANCELLED`. Codes go through the
 * connection's aliases (06 §4.2): an unknown equipment keeps the stop on its unit (`unknown_equipment`), an unknown
 * reason leaves it uncoded (`unknown_code`); the reason is resolved at the stop start and its classification
 * defaults win over `schedule_class`. The classification is taken on create; a later revision re-codes only coding
 * the source itself set, or a stop nobody has coded (owner decision N1); the stated schedule class and the measured
 * capacity loss are source facts, so a revision correcting only them is still a source revision. The plant dates the
 * stop by its calendar; a stated `production_date` that differs opens `production_date_mismatch` (P4 4.7).
 */
@Injectable()
export class DowntimeStopHandler implements NormalizationHandler, OnModuleInit {
  readonly name = 'gateway-downtime-stop';

  constructor(
    private readonly registry: NormalizationHandlerRegistry,
    private readonly events: EventIngestService,
    private readonly codes: GatewayCodeResolver,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  supports(envelope: CanonicalEnvelope): boolean {
    return isGatewayEnvelope(envelope, 'downtime_stop');
  }

  async handle(input: NormalizationInput): Promise<NormalizationResult> {
    const { envelope } = input;
    const message = gatewayMessageOf<DowntimeStopMessage>(
      envelope,
      'downtime_stop',
    );
    const result = await writeGatewayEvent(
      { events: this.events, codes: this.codes },
      {
        envelope,
        unitCode: message.unitCode,
        revision: message.eventRevision,
        cancelled: message.status === 'CANCELLED',
        build: (target) => this.stopOf(envelope, message, target),
      },
    );
    if (
      result.status === 'applied' &&
      result.canonicalEventId &&
      STORED_OUTCOMES.has(result.outcome)
    ) {
      await this.events.reviewStatedDate(
        result.canonicalEventId,
        message.productionDate,
      );
    }
    return result;
  }

  private async stopOf(
    envelope: CanonicalEnvelope,
    message: DowntimeStopMessage,
    target: GatewayEventTarget,
  ): Promise<GatewayEventWrite> {
    const start = new Date(message.startTime);
    const end = message.endTime === null ? null : new Date(message.endTime);
    const codes = await this.codesOf(message, target, start);
    return {
      dto: {
        ...gatewayEventColumns(envelope, target.unitId),
        ...stopColumns(message),
        reasonCodeId: codes.reasonCodeId,
        assetId: codes.assetId,
        startTime: start.toISOString(),
        endTime: end?.toISOString(),
      },
      facts: stopFacts(message),
      end,
      quarantines: codes.quarantines,
    };
  }

  /** Equipment under the unit and the reason in force at the stop start, both after the connection's aliases. */
  private async codesOf(
    message: DowntimeStopMessage,
    target: GatewayEventTarget,
    start: Date,
  ): Promise<StopCodes> {
    const codes: StopCodes = { quarantines: [] };
    if (message.equipmentCode) {
      const asset = await this.codes.equipment(
        target.scope,
        target.unitId,
        message.equipmentCode,
      );
      if (asset.status === 'resolved') codes.assetId = asset.id;
      else codes.quarantines.push(unknownEquipment(asset.delivered));
    }
    if (message.reasonCode) {
      const reason = await this.codes.reason(
        target.scope,
        message.reasonCode,
        start,
      );
      if (reason.status === 'resolved') codes.reasonCodeId = reason.id;
      else {
        codes.quarantines.push(
          unknownStopReason(reason.delivered, reason.notUsable),
        );
      }
    }
    return codes;
  }
}

/** The stop's source facts (06 §5): the reason as delivered, its stated axes and capacity loss, date, provenance. */
function stopFacts(message: DowntimeStopMessage): EventFacts {
  return {
    reason: message.reasonCode,
    statedScheduleClass: message.scheduleClass,
    capacityLossFraction: message.capacityLossFraction,
    productionDate: message.productionDate,
    piSource: piSourceFact(message.piSource),
  };
}

/** The stop's own fields (06 §5): its kind and axes (taken on create), its capacity loss and its text. */
function stopColumns(message: DowntimeStopMessage): Record<string, unknown> {
  return {
    eventType: 'ProductionLoss',
    classification: {
      physicalType: 'downtime',
      scheduleClass: message.scheduleClass ?? 'unknown',
      oeeComponent: 'availability',
      impactMode: message.impact === 'partial' ? 'fractional' : 'full_stop',
    },
    impactFraction: message.capacityLossFraction ?? undefined,
    description: message.description,
  };
}
