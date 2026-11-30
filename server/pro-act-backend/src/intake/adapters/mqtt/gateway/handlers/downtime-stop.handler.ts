import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import { EventIngestService } from '../../../../events/event-ingest.service';
import { MasterDataCodeResolverService } from '../../../../events/master-data-code-resolver.service';
import { unresolvedReason } from '../../../../events/unresolved-reason';
import {
  NormalizationHandler,
  NormalizationHandlerRegistry,
  NormalizationInput,
  NormalizationResult,
} from '../../../../normalization/normalization-handler';
import { DowntimeStopMessage } from '../message-types/downtime-stop';
import {
  assetIdOf,
  gatewayEventColumns,
  GatewayEventWrite,
  gatewayMessageOf,
  isGatewayEnvelope,
  piSourceFact,
  writeGatewayEvent,
} from './gateway-message';

/**
 * Normaliser of `downtime_stop` (06 §3.2): one stop per unit (`downtime:<event_id>` of its connection), open while
 * `end_time` is null, closed and corrected by higher revisions, retracted by `CANCELLED`. Placed on the unit's
 * equipment by `equipment_code` when it is known; the reason is resolved at the stop start (a resolved reason's
 * classification defaults win over `schedule_class`); an unknown reason leaves the stop uncoded with an open
 * `unknown_code` item. The classification is taken on create; later revisions write the source fields only.
 */
@Injectable()
export class DowntimeStopHandler implements NormalizationHandler, OnModuleInit {
  readonly name = 'gateway-downtime-stop';

  constructor(
    private readonly registry: NormalizationHandlerRegistry,
    private readonly events: EventIngestService,
    private readonly codes: MasterDataCodeResolverService,
    @InjectDataSource() private readonly dataSource: DataSource,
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
      { events: this.events, dataSource: this.dataSource },
      {
        envelope,
        unitCode: message.unitCode,
        revision: message.eventRevision,
        cancelled: message.status === 'CANCELLED',
        build: (unitId) => this.stopOf(envelope, message, unitId),
      },
    );
  }

  private async stopOf(
    envelope: CanonicalEnvelope,
    message: DowntimeStopMessage,
    unitId: string,
  ): Promise<GatewayEventWrite> {
    const { tenantId } = envelope;
    const start = new Date(message.startTime);
    const end = message.endTime === null ? null : new Date(message.endTime);
    const assetId = message.equipmentCode
      ? await assetIdOf(
          this.dataSource,
          { tenantId, unitId },
          message.equipmentCode,
        )
      : null;
    const facts = {
      reason: message.reasonCode,
      productionDate: message.productionDate,
      piSource: piSourceFact(message.piSource),
    };
    const codes = await this.codes.resolveFacts(tenantId, facts, start);
    return {
      dto: {
        ...gatewayEventColumns(envelope, unitId),
        ...stopColumns(message),
        ...codes.ids,
        assetId: assetId ?? undefined,
        startTime: start.toISOString(),
        endTime: end?.toISOString(),
      },
      facts,
      end,
      quarantine: unresolvedReason(codes.diagnostics, message.reasonCode),
    };
  }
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
