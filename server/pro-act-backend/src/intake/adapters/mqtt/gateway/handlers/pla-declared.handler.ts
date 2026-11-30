import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { declaredQuantity } from '../../../../../production-event/production-loss';
import { CanonicalEnvelope } from '../../../../envelope/canonical-envelope';
import { EventIngestService } from '../../../../events/event-ingest.service';
import {
  NormalizationHandler,
  NormalizationHandlerRegistry,
  NormalizationInput,
  NormalizationResult,
} from '../../../../normalization/normalization-handler';
import { PlaDeclaredMessage } from '../message-types/pla-declared';
import {
  gatewayEventColumns,
  GatewayEventWrite,
  gatewayMessageOf,
  isGatewayEnvelope,
  writeGatewayEvent,
} from './gateway-message';
import { plaDeclaredFigures, plaSourceFacts } from './pla-figures';

const DESCRIPTION = 'Production loss declared by the plant (gateway)';

/**
 * Normaliser of `pla_declared` (06 §3.1): one declared production loss event per unit and window (`pla:<event_id>`
 * of its connection) whose quantity is the shortfall (0 for overproduction, P3-7) and whose `declaredFigures` keep
 * the plant's figures, status and PI provenance. A higher revision replaces the figures as a source revision (the
 * coding people gave survives); `CANCELLED` retracts the event. Date, shift, cadence, product and the reason split
 * are kept as source facts (Phase 4 and Task 3.4 read them).
 */
@Injectable()
export class PlaDeclaredHandler implements NormalizationHandler, OnModuleInit {
  readonly name = 'gateway-pla-declared';

  constructor(
    private readonly registry: NormalizationHandlerRegistry,
    private readonly events: EventIngestService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  supports(envelope: CanonicalEnvelope): boolean {
    return isGatewayEnvelope(envelope, 'pla_declared');
  }

  handle(input: NormalizationInput): Promise<NormalizationResult> {
    const { envelope } = input;
    const message = gatewayMessageOf<PlaDeclaredMessage>(
      envelope,
      'pla_declared',
    );
    return writeGatewayEvent(
      { events: this.events, dataSource: this.dataSource },
      {
        envelope,
        unitCode: message.unitCode,
        revision: message.eventRevision,
        cancelled: message.status === 'CANCELLED',
        build: (unitId) =>
          Promise.resolve(plaEventOf(envelope, message, unitId)),
      },
    );
  }
}

/** The declared production loss of the message on its unit, with the message's source facts. */
function plaEventOf(
  envelope: CanonicalEnvelope,
  message: PlaDeclaredMessage,
  unitId: string,
): GatewayEventWrite {
  const figures = plaDeclaredFigures(message);
  const end = new Date(message.periodEnd);
  return {
    dto: {
      ...gatewayEventColumns(envelope, unitId),
      eventType: 'ProductionLoss',
      classification: { physicalType: 'production_loss' },
      startTime: new Date(message.periodStart).toISOString(),
      endTime: end.toISOString(),
      description: DESCRIPTION,
      quantity: declaredQuantity(figures),
      quantityUom: figures.uom,
      declaredFigures: figures,
    },
    facts: plaSourceFacts(message),
    end,
  };
}
