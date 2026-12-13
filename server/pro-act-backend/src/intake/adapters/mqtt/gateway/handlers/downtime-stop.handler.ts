import { Injectable, OnModuleInit } from '@nestjs/common';
import { EventFacts } from '../../../../../production-event/revisions/event-facts';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import { EventIngestService } from '../../../../events/event-ingest.service';
import {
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
  writeGatewayEvent,
} from './gateway-message';

/** The stop's equipment and reason as looked up (absent when unknown). */
interface StopCodes {
  assetId?: string;
  reasonCodeId?: string;
}

/**
 * Normaliser of `<prefix>/downtime` (`docs/MQTT_PAYLOADS_FOR_OT.md` §1): one stop per unit (`downtime:<event_id>` of
 * its connection), open while it has no end, closed and corrected by higher revisions, retracted by `CANCELLED`. An
 * unknown equipment keeps the stop on its unit and an unknown reason leaves it uncoded; both stay as delivered in the
 * source facts, with no rejected row (12 Dec 2026). The reason is resolved at the stop start and its classification
 * defaults apply. The classification is taken on create; a later revision re-codes only coding the source itself
 * set, or a stop nobody has coded (owner decision N1); the capacity loss is a source fact, so a revision correcting
 * only it is still a source revision. The plant dates the stop by its calendar.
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

  handle(input: NormalizationInput): Promise<NormalizationResult> {
    const { envelope } = input;
    const message = gatewayMessageOf<DowntimeStopMessage>(
      envelope,
      'downtime_stop',
    );
    return writeGatewayEvent(
      { events: this.events, codes: this.codes },
      {
        envelope,
        unitCode: message.unitCode,
        revision: message.eventRevision,
        cancelled: message.status === 'CANCELLED',
        build: (target) => this.stopOf(envelope, message, target),
      },
    );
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
    };
  }

  /** Equipment under the unit and the reason in force at the stop start; an unknown one is left out. */
  private async codesOf(
    message: DowntimeStopMessage,
    target: GatewayEventTarget,
    start: Date,
  ): Promise<StopCodes> {
    const codes: StopCodes = {};
    if (message.equipmentCode) {
      const asset = await this.codes.equipment(
        target.scope,
        target.unitId,
        message.equipmentCode,
      );
      if (asset.status === 'resolved') codes.assetId = asset.id;
    }
    if (message.reasonCode) {
      const reason = await this.codes.reason(
        target.scope,
        message.reasonCode,
        start,
      );
      if (reason.status === 'resolved') codes.reasonCodeId = reason.id;
    }
    return codes;
  }
}

/** The stop's source facts: the reason and equipment as delivered and the capacity loss. */
function stopFacts(message: DowntimeStopMessage): EventFacts {
  return {
    reason: message.reasonCode,
    equipmentCode: message.equipmentCode,
    capacityLossFraction: message.capacityLossFraction,
  };
}

/** The stop's own fields: its kind and axes (taken on create), its capacity loss and its text. */
function stopColumns(message: DowntimeStopMessage): Record<string, unknown> {
  const partial = message.capacityLossFraction !== null;
  return {
    eventType: 'ProductionLoss',
    classification: {
      physicalType: 'downtime',
      scheduleClass: 'unknown',
      oeeComponent: 'availability',
      impactMode: partial ? 'fractional' : 'full_stop',
    },
    impactFraction: message.capacityLossFraction ?? undefined,
    description: message.description,
  };
}
